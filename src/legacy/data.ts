interface RelicHeroStats {
  atk: number;
  maxHp: number;
  hp: number;
  maxMp: number;
  mp: number;
  mpRegen: number;
  speed: number;
  atkCdMult: number;
  cdMult: number;
  poisonMelee?: boolean;
}

interface RivalRelicStats {
  atk: number;
  maxHp: number;
  hp: number;
  maxMp: number;
  mp: number;
  mpRegen: number;
  speed: number;
  cdMult: number;
  meleeResist: number;
  skillResist: number;
  lifesteal: number;
}

window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.DATA = {
  ASSETS: {
    shopPavilion: "assets/webp/CUSTOM_10_Botanical_Atelier_Pavilion.webp",
    allyTower: "assets/webp/CUSTOM_11_Sanctuary_Lotus_Tower.webp",
    enemyTower: "assets/webp/CUSTOM_12_Obsidian_Rift_Spire.webp",
    terrain: "assets/webp/CUSTOM_01_Magical_Kingdom_Terrain_4x4.webp",
    structures: "assets/webp/CUSTOM_02_Lotus_Towers_Crystal_Rift_4x4.webp",
    kai: "assets/webp/CUSTOM_19_Kai_Canonical_Walk_Action_4x4.webp",
    bugKing: "assets/webp/CUSTOM_04_Chibi_Bug_King_6Limb_4x4.webp",
    bugKingCaped: "assets/webp/CUSTOM_16_BugKing_Walk_Action_4x4.webp",
    swarm: "assets/webp/CUSTOM_05_Bug_Swarm_Purification_4x4.webp",
    vfx: "assets/webp/CUSTOM_06_Purification_VFX_Z7_4x4.webp",
    skills: "assets/webp/CUSTOM_07_Botanical_Skill_Icons_4x4.webp",
    relics: "assets/webp/CUSTOM_08_Plant_Relic_Icons_4x4.webp",
    statusVfx: "assets/webp/CUSTOM_14_Status_Effects_VFX_4x4.webp",
    neutrals: "assets/webp/CUSTOM_17_Neutral_Jungle_Mobs_4x4.webp",
    secrets: "assets/webp/CUSTOM_18_Secret_Relic_Shrines_4x4.webp",
    voidVfx: "assets/webp/CUSTOM_20_BugKing_Void_VFX_4x4.webp",
    frostKing: "assets/webp/CUSTOM_21_Frost_Mantis_King_4x4.webp",
    clockworkKing: "assets/webp/CUSTOM_22_Clockwork_Brass_Emperor_4x4.webp",
    solarKing: "assets/webp/CUSTOM_23_Solar_Ember_Sovereign_4x4.webp",
    consumables: "assets/webp/CUSTOM_24_WC3_Consumables_4x4.webp",
    obsidianWarden: "assets/webp/CUSTOM_08a_Obsidian_Warden.webp",
    obsidianLackey: "assets/webp/CUSTOM_08b_Obsidian_Lackey.webp",
    relicAltar: "assets/webp/CUSTOM_08c_Relic_Altar.webp",
    spyWard: "assets/webp/CUSTOM_08d_Spy_Ward.webp",
    allyT2Melee: "assets/webp/CUSTOM_09a_Ally_T2_Melee.webp",
    allyT2Ranged: "assets/webp/CUSTOM_09b_Ally_T2_Ranged.webp",
    enemyT2Melee: "assets/webp/CUSTOM_09c_Enemy_T2_Melee.webp",
    enemyT2Ranged: "assets/webp/CUSTOM_09d_Enemy_T2_Ranged.webp",
    propBridge: "assets/webp/PROP_BRIDGE.webp",
    propLamp: "assets/webp/PROP_LAMP.webp",
    propFountain: "assets/webp/PROP_FOUNTAIN.webp",
    propWall: "assets/webp/PROP_WALL.webp",
    propTree: "assets/webp/PROP_TREE.webp",
    propBush: "assets/webp/PROP_BUSH.webp",
    propBoulder: "assets/webp/PROP_BOULDER.webp",
    propVoidSpire: "assets/webp/PROP_VOID_SPIRE.webp",
    propSakuraTree: "assets/webp/PROP_SAKURA_TREE.webp",
    propGazebo: "assets/webp/PROP_GAZEBO.webp",
    propStoneArch: "assets/webp/PROP_STONE_ARCH.webp",
    propLotusPond: "assets/webp/PROP_LOTUS_POND.webp",
    propBanner: "assets/webp/PROP_BANNER.webp",
    propRuinPillar: "assets/webp/PROP_RUIN_PILLAR.webp",
    propVoidBrazier: "assets/webp/PROP_VOID_BRAZIER.webp",
    propCrystalCluster: "assets/webp/PROP_CRYSTAL_CLUSTER.webp",
    portraitKai: "assets/webp/PORTRAIT_01_Kai_Ult.webp",
    portraitVoid: "assets/webp/PORTRAIT_02_VoidKing_Ult.webp",
    portraitFrost: "assets/webp/PORTRAIT_03_FrostKing_Ult.webp",
    portraitClockwork: "assets/webp/PORTRAIT_04_ClockworkKing_Ult.webp",
    portraitSolar: "assets/webp/PORTRAIT_05_SolarKing_Ult.webp",
    portraitSage: "assets/webp/PORTRAIT_06_LotusSage_Ult.webp",
    portraitPhantom: "assets/webp/PORTRAIT_07_PhantomKing_Ult.webp",
    lotusSage: "assets/webp/CUSTOM_28_Lotus_Sage_Partner_4x4.webp",
    ironwoodTank: "assets/webp/CUSTOM_29_Ironwood_Tank_4x4.webp",
    sunpetalArcher: "assets/webp/CUSTOM_30_Sunpetal_Archer_4x4.webp",
    portraitIronwood: "assets/webp/PORTRAIT_08_IronwoodTank_Ult.webp",
    portraitSunpetal: "assets/webp/PORTRAIT_09_SunpetalArcher_Ult.webp",
    elemVfx: "assets/webp/CUSTOM_26_Elemental_Boss_VFX_4x4.webp",
    mapProps: "assets/webp/CUSTOM_27_Map_Interactive_Props_4x4.webp",
    venomKing: "assets/webp/CUSTOM_31_Venom_Stag_King_4x4.webp",
    stormKing: "assets/webp/CUSTOM_32_Storm_Tempest_King_4x4.webp",
    portraitVenom: "assets/webp/PORTRAIT_10_VenomKing_Ult.webp",
    portraitStorm: "assets/webp/PORTRAIT_11_StormKing_Ult.webp",
    valleyProps: "assets/webp/CUSTOM_33_Sanctuary_Valley_Props_4x4.webp",
    extraSummons: "assets/webp/CUSTOM_34_Extra_Monster_Summons_4x4.webp",
    tileGrassMeadow: "assets/webp/TILE_GRASS_MEADOW.webp",
    tileStoneRoad: "assets/webp/TILE_STONE_ROAD.webp",
    tileVoidGround: "assets/webp/TILE_VOID_GROUND.webp",
    tileKoiWater: "assets/webp/TILE_KOI_WATER.webp",
    decalSakuraPetals: "assets/webp/DECAL_SAKURA_PETALS.webp",
    decalLilyPads: "assets/webp/DECAL_LILY_PADS.webp",
    decalMossStones: "assets/webp/DECAL_MOSS_STONES.webp",
    decalVoidCracks: "assets/webp/DECAL_VOID_CRACKS.webp",
    structBridgeH: "assets/webp/STRUCT_BRIDGE_H.webp",
    structWallH: "assets/webp/STRUCT_WALL_H.webp",
    structArchH: "assets/webp/STRUCT_ARCH_H.webp",
    structVoidWallH: "assets/webp/STRUCT_VOID_WALL_H.webp",
    propSakuraTreeB: "assets/webp/PROP_SAKURA_TREE_B.webp",
    propPineTree: "assets/webp/PROP_PINE_TREE.webp",
    propBoulderB: "assets/webp/PROP_BOULDER_B.webp",
    propBambooGrove: "assets/webp/PROP_BAMBOO_GROVE.webp",
    // v7.5.0 Modular 9-Slice Lego Kit (20 hand-painted ~82-86 deg pieces)
    legoBridgeDeckMid: "assets/webp/LEGO_BRIDGE_DECK_MID.webp",
    legoBridgeRailTop: "assets/webp/LEGO_BRIDGE_RAIL_TOP.webp",
    legoBridgeRailBotArch: "assets/webp/LEGO_BRIDGE_RAIL_BOT_ARCH.webp",
    legoBridgeEndCap: "assets/webp/LEGO_BRIDGE_END_CAP.webp",
    legoWallJadeH: "assets/webp/LEGO_WALL_JADE_H.webp",
    legoWallJadeV86: "assets/webp/LEGO_WALL_JADE_V86.webp",
    legoGateJade86: "assets/webp/LEGO_GATE_JADE_86.webp",
    legoWallJadeCorner: "assets/webp/LEGO_WALL_JADE_CORNER.webp",
    legoStairsStone: "assets/webp/LEGO_STAIRS_STONE.webp",
    legoBankSanctuary: "assets/webp/LEGO_BANK_SANCTUARY.webp",
    legoRidgeMossy: "assets/webp/LEGO_RIDGE_MOSSY.webp",
    legoMedallionGoldLotus: "assets/webp/LEGO_MEDALLION_GOLD_LOTUS.webp",
    legoWallVoidH: "assets/webp/LEGO_WALL_VOID_H.webp",
    legoWallVoidV86: "assets/webp/LEGO_WALL_VOID_V86.webp",
    legoGateVoid86: "assets/webp/LEGO_GATE_VOID_86.webp",
    legoWallVoidCorner: "assets/webp/LEGO_WALL_VOID_CORNER.webp",
    legoBankVoid: "assets/webp/LEGO_BANK_VOID.webp",
    legoRidgeVoid: "assets/webp/LEGO_RIDGE_VOID.webp",
    legoMedallionVoidRune: "assets/webp/LEGO_MEDALLION_VOID_RUNE.webp",
    legoIslandSunkenRing: "assets/webp/LEGO_ISLAND_SUNKEN_RING.webp",
    // v7.6.0 Shared Royal Causeway & Sanctuary Valley 9-Slice Lego Kit (16 pieces)
    legoFountainWallW: "assets/webp/LEGO_FOUNTAIN_WALL_W.webp",
    legoPlazaMarbleCurved: "assets/webp/LEGO_PLAZA_MARBLE_CURVED.webp",
    legoBalustradeH: "assets/webp/LEGO_BALUSTRADE_H.webp",
    legoBalustradeDiag: "assets/webp/LEGO_BALUSTRADE_DIAG.webp",
    legoHedgeTrimH: "assets/webp/LEGO_HEDGE_TRIM_H.webp",
    legoBrazierGoldPillar: "assets/webp/LEGO_BRAZIER_GOLD_PILLAR.webp",
    legoRapidsWaterfall: "assets/webp/LEGO_RAPIDS_WATERFALL.webp",
    legoShrineRuneRing: "assets/webp/LEGO_SHRINE_RUNE_RING.webp",
    legoIslandPoolCenter: "assets/webp/LEGO_ISLAND_POOL_CENTER.webp",
    legoDirtTrailPatch: "assets/webp/LEGO_DIRT_TRAIL_PATCH.webp",
    legoJunglePadStone: "assets/webp/LEGO_JUNGLE_PAD_STONE.webp",
    legoVoidGatehouseE: "assets/webp/LEGO_VOID_GATEHOUSE_E.webp",
    legoVoidRampartDiag: "assets/webp/LEGO_VOID_RAMPART_DIAG.webp",
    legoVoidBastionTower: "assets/webp/LEGO_VOID_BASTION_TOWER.webp",
    legoVoidRiftFloor: "assets/webp/LEGO_VOID_RIFT_FLOOR.webp",
    legoVoidTreeCanopy: "assets/webp/LEGO_VOID_TREE_CANOPY.webp",
    // v7.7.0 Grand Sanctuary Courtyard Architecture & Duo-Combo Comic Cut-Ins
    legoColonnadeArchNw: "assets/webp/LEGO_COLONNADE_ARCH_NW.webp",
    legoAtelierCourtyardFloor: "assets/webp/LEGO_ATELIER_COURTYARD_FLOOR.webp",
    legoAtelierPergolaMain: "assets/webp/LEGO_ATELIER_PERGOLA_MAIN.webp",
    legoTerraceBalconySw: "assets/webp/LEGO_TERRACE_BALCONY_SW.webp",
    comicDuoSageLin: "assets/webp/COMIC_DUO_SAGE_LIN.webp",
    comicDuoIronwood: "assets/webp/COMIC_DUO_IRONWOOD.webp",
    comicDuoSunpetal: "assets/webp/COMIC_DUO_SUNPETAL.webp",
    // v7.8.0 Luminous Mire · Whispering Fen (4th WOW Fantasy Marshland Realm)
    tileMirePeatGround: "assets/webp/TILE_MIRE_PEAT_GROUND.webp",
    legoMudBogPool: "assets/webp/LEGO_MUD_BOG_POOL.webp",
    legoTimberBoardwalk: "assets/webp/LEGO_TIMBER_BOARDWALK.webp",
    legoGlowMushroomGrove: "assets/webp/LEGO_GLOW_MUSHROOM_GROVE.webp",
    legoReedStealthThicket: "assets/webp/LEGO_REED_STEALTH_THICKET.webp",
    // v7.9.0 Unified Whole-Piece West Sanctuary Citadel & Multi-Tier Botanical Grove Kit
    sanctuaryCitadelWhole: "assets/webp/SANCTUARY_CITADEL_WHOLE.webp",
    propCypressTall: "assets/webp/PROP_CYPRESS_TALL.webp",
    propCanopyGiant: "assets/webp/PROP_CANOPY_GIANT.webp",
    propShortShrubBloom: "assets/webp/PROP_SHORT_SHRUB_BLOOM.webp",
    // v8.0.0 Unique Per-Map Civilizations (Sylvan Valley + Twilight Stilt Mire + Biome Tiles)
    valleySylvanCitadelWhole: "assets/webp/VALLEY_SYLVAN_CITADEL_WHOLE.webp",
    mireStiltCitadelWhole: "assets/webp/MIRE_STILT_CITADEL_WHOLE.webp",
    tileValleyGoldenMeadow: "assets/webp/TILE_VALLEY_GOLDEN_MEADOW.webp",
    tileValleyMossFlagstone: "assets/webp/TILE_VALLEY_MOSS_FLAGSTONE.webp",
    tileMireBoardwalkRoad: "assets/webp/TILE_MIRE_BOARDWALK_ROAD.webp"
  },

  PLAYABLE_HEROES: [
    {
      key: "kai",
      imgKey: "kai",
      portraitKey: "portraitKai",
      color: "#34d399",
      name: { en: "Hero Kai", zh: "小凱英雄" },
      role: { en: "Lotus Striker", zh: "蓮華戰士" },
      tag: { en: "Balanced", zh: "均衡全能" },
      hp: 1120, mp: 260, atk: 54, speed: 214, atkRange: 105, mpRegen: 8.0
    },
    {
      key: "sage",
      imgKey: "lotusSage",
      portraitKey: "portraitSage",
      color: "#2dd4bf",
      name: { en: "Sage Lin", zh: "蓮竹行者·林" },
      role: { en: "Mystic Healer", zh: "蓮露療癒" },
      tag: { en: "+MP & Heal", zh: "魔力回春" },
      hp: 1060, mp: 320, atk: 50, speed: 216, atkRange: 155, mpRegen: 10.2
    },
    {
      key: "ironwood",
      imgKey: "ironwoodTank",
      portraitKey: "portraitIronwood",
      color: "#f59e0b",
      name: { en: "Ironwood", zh: "鐵木先鋒" },
      role: { en: "Bastion Tank", zh: "蒼竹巨盾" },
      tag: { en: "+25% HP", zh: "高防護盾" },
      hp: 1400, mp: 240, atk: 49, speed: 204, atkRange: 100, mpRegen: 7.5
    },
    {
      key: "sunpetal",
      imgKey: "sunpetalArcher",
      portraitKey: "portraitSunpetal",
      color: "#fb7185",
      name: { en: "Sunpetal", zh: "日瓣射手" },
      role: { en: "Solar Archer", zh: "晨光神射" },
      tag: { en: "+Range & Spd", zh: "遠程疾風" },
      hp: 990, mp: 270, atk: 59, speed: 228, atkRange: 185, mpRegen: 8.4
    }
  ],

  DUO_COMBOS: {
    sage: {
      key: "sage",
      imgKey: "comicDuoSageLin",
      accent: "#34d399",
      title: { en: "TWIN LOTUS PURIFICATION WAVE!", zh: "雙蓮淨化波動！" },
      sub: { en: "AoE Cleanse · +35% Heal · Radiant Wave", zh: "全異常淨化 · 回復35%生命 · 聖蓮衝擊" }
    },
    ironwood: {
      key: "ironwood",
      imgKey: "comicDuoIronwood",
      accent: "#f59e0b",
      title: { en: "AEGIS BAMBOO FORTRESS SLAM!", zh: "蒼竹神盾震擊！" },
      sub: { en: "1.6s AoE Stun · +320 Sanctuary Shield", zh: "1.6秒群體暈眩 · 320聖域護盾" }
    },
    sunpetal: {
      key: "sunpetal",
      imgKey: "comicDuoSunpetal",
      accent: "#fb7185",
      title: { en: "GOLDEN DAWN PETAL VOLLEY!", zh: "金晨花雨連射！" },
      sub: { en: "9-Arrow Solar Barrage · Haste Surge", zh: "九連晨光箭雨 · 疾風加速" }
    }
  },

  /* Multi-Map Arena Definitions (Map 1: 1-Lane Causeway 3840x1646, Map 2: 2-Lane Valley 5120x2880 2x2 Tiled!) */
  MAPS: {
    royal_causeway_modular: {
      id: "royal_causeway_modular",
      useTilemap: true,
      W: 3840,
      H: 1646,
      LANE_Y: 840,
      lanes: [840],
      defaultZoom: 1.0,
      tiles: null,
      label: { en: "Royal Causeway · Modular", zh: "皇家大道 · 模組化地圖" },
      minimapLabel: { en: "ROYAL CAUSEWAY · 0-BG MODULAR", zh: "皇家大道 · 零底圖模組戰場" },
      modularBadge: { en: "0-BG TILEMAP", zh: "零底圖" },
      HEART: { x: 503, y: 840, r: 74, maxHp: 7200 },
      RIFT: { x: 3500, y: 840, r: 76, maxHp: 7200 },
      SHOP_ZONE: { x: 758, y: 639, r: 165 },
      COLOSSUS_PIT: { x: 1920, y: 345, r: 115 },
      RELIC_BOSS_PIT: { x: 1920, y: 1355, r: 108 },
      ALLIED_TOWERS: [
        { id: "mrc_ally_inner", lane: 0, requires: "mrc_ally_outer", x: 1220, y: 840, r: 46, maxHp: 5200 },
        { id: "mrc_ally_outer", lane: 0, requires: null, x: 1660, y: 840, r: 46, maxHp: 4200 }
      ],
      ENEMY_TOWERS: [
        { id: "mrc_enemy_outer", lane: 0, requires: null, x: 2320, y: 840, r: 46, maxHp: 4200 },
        { id: "mrc_enemy_inner", lane: 0, requires: "mrc_enemy_outer", x: 2820, y: 840, r: 46, maxHp: 5200 }
      ],
      BUSHES: [
        { x: 1620, y: 635, r: 74 },
        { x: 1620, y: 1045, r: 74 },
        { x: 1980, y: 635, r: 74 },
        { x: 1980, y: 1045, r: 74 }
      ],
      NEUTRAL_CAMPS: [
        { id: "mrc_crab", row: 0, x: 1600, y: 455, maxHp: 520, atk: 18, spd: 82, shards: 55, xp: 65, buff: "speed", dropCol: 0, name: { en: "Crystal Dew Crab", zh: "水晶露蟹" } },
        { id: "mrc_golem", row: 1, x: 1260, y: 1245, maxHp: 820, atk: 26, spd: 64, shards: 70, xp: 85, buff: "vitality", dropCol: 1, name: { en: "Mossy Stone Golem", zh: "青苔石像" } },
        { id: "mrc_deer", row: 2, x: 1690, y: 1365, maxHp: 640, atk: 22, spd: 96, shards: 65, xp: 78, buff: "mana", dropCol: 2, name: { en: "Forest Spirit Deer", zh: "森林靈鹿" } },
        { id: "mrc_beetle", row: 3, x: 2200, y: 1255, maxHp: 720, atk: 18, spd: 104, shards: 105, xp: 110, buff: "jackpot", dropCol: 0, name: { en: "Gold Chest Beetle", zh: "黃金秘寶甲蟲" } }
      ]
    },
    sanctuary_valley_modular: {
      id: "sanctuary_valley_modular",
      useTilemap: true,
      W: 5120,
      H: 2880,
      LANE_Y: 1440,
      lanes: [760, 2120],
      defaultZoom: 0.85,
      tiles: null,
      label: { en: "Sanctuary Valley · Modular", zh: "聖殿雙谷 · 模組化地圖" },
      minimapLabel: { en: "SANCTUARY VALLEY · 0-BG MODULAR", zh: "聖殿雙谷 · 零底圖模組戰場" },
      modularBadge: { en: "0-BG TILEMAP", zh: "零底圖" },
      HEART: { x: 535, y: 1440, r: 78, maxHp: 8400 },
      RIFT: { x: 4660, y: 1440, r: 80, maxHp: 8400 },
      SHOP_ZONE: { x: 816, y: 1221, r: 175 },
      COLOSSUS_PIT: { x: 2560, y: 1440, r: 135 },
      RELIC_BOSS_PIT: { x: 2560, y: 2180, r: 116 },
      ALLIED_TOWERS: [
        { id: "msv_ally_n_inner", lane: 0, requires: "msv_ally_n_outer", x: 1520, y: 760, r: 46, maxHp: 5200 },
        { id: "msv_ally_n_outer", lane: 0, requires: null, x: 2120, y: 760, r: 46, maxHp: 4200 },
        { id: "msv_ally_s_inner", lane: 1, requires: "msv_ally_s_outer", x: 1520, y: 2120, r: 46, maxHp: 5200 },
        { id: "msv_ally_s_outer", lane: 1, requires: null, x: 2120, y: 2120, r: 46, maxHp: 4200 }
      ],
      ENEMY_TOWERS: [
        { id: "msv_enemy_n_outer", lane: 0, requires: null, x: 3000, y: 760, r: 46, maxHp: 4200 },
        { id: "msv_enemy_n_inner", lane: 0, requires: "msv_enemy_n_outer", x: 3600, y: 760, r: 46, maxHp: 5200 },
        { id: "msv_enemy_s_outer", lane: 1, requires: null, x: 3000, y: 2120, r: 46, maxHp: 4200 },
        { id: "msv_enemy_s_inner", lane: 1, requires: "msv_enemy_s_outer", x: 3600, y: 2120, r: 46, maxHp: 5200 }
      ],
      BUSHES: [
        { x: 1860, y: 980, r: 78 },
        { x: 1860, y: 1900, r: 78 },
        { x: 3260, y: 980, r: 78 },
        { x: 3260, y: 1900, r: 78 }
      ],
      NEUTRAL_CAMPS: [
        { id: "msv_crab_n", row: 0, x: 2060, y: 320, maxHp: 560, atk: 20, spd: 86, shards: 60, xp: 70, buff: "speed", dropCol: 0, name: { en: "Valley Dew Crab", zh: "山谷露蟹" } },
        { id: "msv_golem_nw", row: 1, x: 1680, y: 1140, maxHp: 880, atk: 28, spd: 66, shards: 75, xp: 90, buff: "vitality", dropCol: 1, name: { en: "Sanctuary Golem", zh: "聖殿石像" } },
        { id: "msv_deer_sw", row: 2, x: 1680, y: 1740, maxHp: 680, atk: 24, spd: 98, shards: 70, xp: 85, buff: "mana", dropCol: 2, name: { en: "Valley Spirit Deer", zh: "幽谷靈鹿" } },
        { id: "msv_beetle_s", row: 3, x: 2060, y: 2560, maxHp: 760, atk: 20, spd: 106, shards: 115, xp: 120, buff: "jackpot", dropCol: 0, name: { en: "Golden Valley Beetle", zh: "黃金幽谷甲蟲" } },
        { id: "msv_golem_ne", row: 1, x: 3360, y: 1140, maxHp: 940, atk: 32, spd: 68, shards: 80, xp: 98, buff: "vitality", dropCol: 1, name: { en: "Obsidian Guard Golem", zh: "黑曜守衛石像" } },
        { id: "msv_deer_se", row: 2, x: 3360, y: 1740, maxHp: 740, atk: 26, spd: 100, shards: 75, xp: 90, buff: "mana", dropCol: 2, name: { en: "Twilight Spirit Stag", zh: "暮光靈鹿" } }
      ]
    },
    luminous_mire_modular: {
      id: "luminous_mire_modular",
      useTilemap: true,
      W: 4200,
      H: 2100,
      LANE_Y: 1050,
      lanes: [560, 1540],
      defaultZoom: 0.90,
      tiles: null,
      label: { en: "Luminous Mire · Whispering Fen", zh: "螢光迷沼 · 秘境濕地" },
      minimapLabel: { en: "LUMINOUS MIRE · STEALTH FEN", zh: "螢光迷沼 · 潛行泥沼戰場" },
      modularBadge: { en: "NEW · STEALTH FEN", zh: "新地圖·潛行泥沼" },
      HEART: { x: 488, y: 1050, r: 76, maxHp: 7800 },
      RIFT: { x: 3770, y: 1050, r: 78, maxHp: 7800 },
      SHOP_ZONE: { x: 704, y: 854, r: 165 },
      COLOSSUS_PIT: { x: 2100, y: 1050, r: 120 },
      RELIC_BOSS_PIT: { x: 2100, y: 315, r: 106 },
      ALLIED_TOWERS: [
        { id: "lm_ally_top_in", lane: 0, requires: "lm_ally_top_out", x: 1120, y: 560, r: 46, maxHp: 5200 },
        { id: "lm_ally_top_out", lane: 0, requires: null, x: 1620, y: 560, r: 46, maxHp: 4200 },
        { id: "lm_ally_bot_in", lane: 1, requires: "lm_ally_bot_out", x: 1120, y: 1540, r: 46, maxHp: 5200 },
        { id: "lm_ally_bot_out", lane: 1, requires: null, x: 1620, y: 1540, r: 46, maxHp: 4200 }
      ],
      ENEMY_TOWERS: [
        { id: "lm_enemy_top_out", lane: 0, requires: null, x: 2580, y: 560, r: 46, maxHp: 4200 },
        { id: "lm_enemy_top_in", lane: 0, requires: "lm_enemy_top_out", x: 3080, y: 560, r: 46, maxHp: 5200 },
        { id: "lm_enemy_bot_out", lane: 1, requires: null, x: 2580, y: 1540, r: 46, maxHp: 4200 },
        { id: "lm_enemy_bot_in", lane: 1, requires: "lm_enemy_bot_out", x: 3080, y: 1540, r: 46, maxHp: 5200 }
      ],
      BUSHES: [
        { x: 1180, y: 445, r: 78 },
        { x: 1640, y: 445, r: 80 },
        { x: 2560, y: 445, r: 80 },
        { x: 3020, y: 445, r: 78 },
        { x: 1180, y: 1655, r: 78 },
        { x: 1640, y: 1655, r: 80 },
        { x: 2560, y: 1655, r: 80 },
        { x: 3020, y: 1655, r: 78 },
        { x: 1160, y: 1050, r: 84 },
        { x: 1580, y: 910, r: 80 },
        { x: 1580, y: 1190, r: 80 },
        { x: 2620, y: 910, r: 80 },
        { x: 2620, y: 1190, r: 80 },
        { x: 3040, y: 1050, r: 84 }
      ],
      NEUTRAL_CAMPS: [
        { id: "lm_crab", row: 0, x: 1380, y: 820, maxHp: 540, atk: 19, spd: 84, shards: 58, xp: 68, buff: "speed", dropCol: 0, name: { en: "Luminous Fen Crab", zh: "螢光沼蟹" } },
        { id: "lm_golem", row: 1, x: 1380, y: 1280, maxHp: 840, atk: 27, spd: 64, shards: 74, xp: 88, buff: "vitality", dropCol: 1, name: { en: "Peat Moss Golem", zh: "泥苔石像" } },
        { id: "lm_deer", row: 2, x: 2820, y: 820, maxHp: 660, atk: 23, spd: 96, shards: 68, xp: 80, buff: "mana", dropCol: 2, name: { en: "Whispering Marsh Stag", zh: "迷沼靈鹿" } },
        { id: "lm_beetle", row: 3, x: 2820, y: 1280, maxHp: 740, atk: 19, spd: 104, shards: 110, xp: 115, buff: "jackpot", dropCol: 0, name: { en: "Glowcap Amber Beetle", zh: "螢菇琥珀甲蟲" } }
      ]
    },
    sakura_shrine_modular: {
      id: "sakura_shrine_modular",
      useTilemap: true,
      W: 3840,
      H: 2160,
      LANE_Y: 1080,
      lanes: [360, 1080, 1800],
      defaultZoom: 0.90,
      tiles: null,
      label: { en: "Sakura Shrine · Modular", zh: "櫻蓮古社 · 模組化地圖" },
      minimapLabel: { en: "SAKURA SHRINE · 0-BG MODULAR TILEMAP", zh: "櫻蓮古社 · 零底圖模組戰場" },
      modularBadge: { en: "0-BG TILEMAP", zh: "零底圖" },
      aiAdvantage: {
        enabled: true,
        hpMult: 1.18,
        atkMult: 1.15,
        spdMult: 1.12,
        xpMult: 1.20,
        waveCadenceMult: 0.85,
        enemyWardCdMult: 0.70,
        maxEnemyWards: 3,
        playerVisionMult: 0.88,
        badge: { en: "AI ADV", zh: "AI 優勢" }
      },
      HEART: { x: 420, y: 1080, r: 76, maxHp: 7400 },
      RIFT: { x: 3420, y: 1080, r: 80, maxHp: 8800 },
      SHOP_ZONE: { x: 480, y: 520, r: 245 },
      COLOSSUS_PIT: { x: 1920, y: 1080, r: 128 },
      RELIC_BOSS_PIT: { x: 1920, y: 1520, r: 112 },
      ALLIED_TOWERS: [
        { id: "msl_ally_mid_inner", lane: 1, requires: "msl_ally_mid_outer", x: 1040, y: 1080, r: 46, maxHp: 5000 },
        { id: "msl_ally_mid_outer", lane: 1, requires: null, x: 1460, y: 1080, r: 46, maxHp: 4000 },
        { id: "msl_ally_top", lane: 0, requires: null, x: 1380, y: 360, r: 44, maxHp: 4000 },
        { id: "msl_ally_bot", lane: 2, requires: null, x: 1380, y: 1800, r: 44, maxHp: 4000 }
      ],
      ENEMY_TOWERS: [
        { id: "msl_enemy_mid_vanguard", lane: 1, requires: null, x: 2380, y: 1080, r: 46, maxHp: 4800 },
        { id: "msl_enemy_mid_inner", lane: 1, requires: "msl_enemy_mid_vanguard", x: 2860, y: 1080, r: 48, maxHp: 5800 },
        { id: "msl_enemy_top_outer", lane: 0, requires: null, x: 2440, y: 360, r: 46, maxHp: 4800 },
        { id: "msl_enemy_bot_outer", lane: 2, requires: null, x: 2440, y: 1800, r: 46, maxHp: 4800 },
        { id: "msl_enemy_citadel_guard", lane: 1, requires: "msl_enemy_mid_inner", x: 3140, y: 1080, r: 48, maxHp: 6200 }
      ],
      BUSHES: [
        { x: 1480, y: 690, r: 74 },
        { x: 1480, y: 1470, r: 74 },
        { x: 2320, y: 690, r: 76 },
        { x: 2320, y: 1470, r: 76 }
      ],
      NEUTRAL_CAMPS: [
        { id: "msl_crab_n", row: 0, x: 1340, y: 740, maxHp: 580, atk: 20, spd: 84, shards: 60, xp: 70, buff: "speed", dropCol: 0, name: { en: "Sakura Dew Crab", zh: "櫻露水晶蟹" } },
        { id: "msl_deer_s", row: 2, x: 1340, y: 1420, maxHp: 720, atk: 24, spd: 98, shards: 70, xp: 85, buff: "mana", dropCol: 2, name: { en: "Lotus Spirit Deer", zh: "蓮華靈鹿" } },
        { id: "msl_golem_nw", row: 1, x: 1120, y: 480, maxHp: 900, atk: 30, spd: 66, shards: 75, xp: 95, buff: "vitality", dropCol: 1, name: { en: "Shrine Moss Golem", zh: "古社青苔巨像" } },
        { id: "msl_beetle_sw", row: 3, x: 1120, y: 1680, maxHp: 800, atk: 20, spd: 106, shards: 115, xp: 120, buff: "jackpot", dropCol: 0, name: { en: "Lantern Chest Beetle", zh: "燈籠秘寶甲蟲" } },
        { id: "msl_golem_e", row: 1, x: 2660, y: 680, maxHp: 980, atk: 34, spd: 70, shards: 85, xp: 105, buff: "vitality", dropCol: 1, name: { en: "Void Shrine Golem", zh: "虛空古社巨像" } },
        { id: "msl_crab_e", row: 0, x: 2660, y: 1480, maxHp: 680, atk: 24, spd: 90, shards: 70, xp: 80, buff: "speed", dropCol: 0, name: { en: "Twilight Koi Crab", zh: "暮色錦鯉蟹" } }
      ],
      SECRET_SHRINES: [
        { id: "msl_chest_w", row: 0, x: 760, y: 1840, maxHp: 600, shards: 120, xp: 125, reward: "power", name: { en: "Sakura Courtyard Chest", zh: "櫻庭金蓮寶箱" } },
        { id: "msl_altar_n", row: 1, x: 1920, y: 150, maxHp: 960, shards: 150, xp: 175, reward: "crown", name: { en: "North Koi Canal Altar", zh: "北錦鯉渠秘壇" } },
        { id: "msl_vault_s", row: 2, x: 1920, y: 2010, maxHp: 1020, shards: 170, xp: 195, reward: "vault", name: { en: "South Lotus Basin Vault", zh: "南蓮池黑曜秘庫" } },
        { id: "msl_chest_e", row: 0, x: 3080, y: 420, maxHp: 960, shards: 185, xp: 210, reward: "power", name: { en: "Void Citadel Relic Cache", zh: "虛空聖殿秘寶匣" } }
      ]
    }
  },

  /* Playable/AI Ally Guardian Archetypes (all 2.0H Chibi scale-locked to Hero Kai!) */
  ALLY_ARCHETYPES: {
    sage: {
      key: "sage", imgKey: "lotusSage", portraitKey: "portraitSage",
      color: "#2dd4bf", ringColor: "rgba(45, 212, 191, 0.72)",
      name: { en: "Sage Lin", zh: "蓮竹行者·林" },
      role: "support", lanePref: 0, range: 265,
      hp: 1240, mp: 280, atk: 44, speed: 212,
      spawnOffX: 165, spawnOffY: 70
    },
    ironwood: {
      key: "ironwood", imgKey: "ironwoodTank", portraitKey: "portraitIronwood",
      color: "#f59e0b", ringColor: "rgba(245, 158, 11, 0.78)",
      name: { en: "Ironwood", zh: "鐵木先鋒" },
      role: "tank", lanePref: 0, range: 112,
      hp: 1620, mp: 240, atk: 40, speed: 204,
      spawnOffX: 235, spawnOffY: -78
    },
    sunpetal: {
      key: "sunpetal", imgKey: "sunpetalArcher", portraitKey: "portraitSunpetal",
      color: "#fb7185", ringColor: "rgba(251, 113, 133, 0.78)",
      name: { en: "Sunpetal", zh: "日瓣射手" },
      role: "marksman", lanePref: 1, range: 390,
      hp: 1080, mp: 260, atk: 54, speed: 226,
      spawnOffX: 155, spawnOffY: -96
    }
  },

  /* Seamless Native 21:9 2K Royal Causeway (3061x1312 -> 3840x1646, exact 2.333:1, ZERO seams!) */
  WORLD: {
    W: 3840,
    H: 1646,
    LANE_Y: 840,
    HEART: { x: 503, y: 840, r: 74, maxHp: 7200 },
    RIFT: { x: 3500, y: 840, r: 76, maxHp: 7200 },
    SHOP_ZONE: { x: 758, y: 639, r: 165 },
    COLOSSUS_PIT: { x: 1920, y: 345, r: 115 },
    RELIC_BOSS_PIT: { x: 1920, y: 1355, r: 108 },
    ALLIED_TOWERS: [
      { id: "ally_inner", x: 1220, y: 840, r: 46, maxHp: 5200 },
      { id: "ally_outer", x: 1660, y: 840, r: 46, maxHp: 4200 }
    ],
    ENEMY_TOWERS: [
      { id: "enemy_outer", x: 2320, y: 840, r: 46, maxHp: 4200 },
      { id: "enemy_inner", x: 2820, y: 840, r: 46, maxHp: 5200 }
    ],
    BUSHES: [
      { x: 1620, y: 635, r: 74 },
      { x: 1620, y: 1045, r: 74 },
      { x: 1980, y: 635, r: 74 },
      { x: 1980, y: 1045, r: 74 },
      { x: 2360, y: 635, r: 74 },
      { x: 2360, y: 1045, r: 74 }
    ],
    NEUTRAL_CAMPS: [
      { id: "dew_crab", row: 0, x: 1940, y: 1235, maxHp: 520, atk: 18, spd: 82, shards: 55, xp: 65, buff: "speed", dropCol: 0, name: { en: "Golden Dew Crab", zh: "金露水晶蟹" } },
      { id: "moss_golem", row: 1, x: 1360, y: 385, maxHp: 820, atk: 28, spd: 64, shards: 70, xp: 90, buff: "vitality", dropCol: 1, name: { en: "Jade Moss Golem", zh: "翡翠青苔巨像" } },
      { id: "mana_deer", row: 2, x: 1360, y: 1285, maxHp: 680, atk: 22, spd: 96, shards: 65, xp: 80, buff: "mana", dropCol: 2, name: { en: "Sapphire Spirit Deer", zh: "藍晶靈鹿" } },
      { id: "chest_beetle", row: 3, x: 2480, y: 1265, maxHp: 740, atk: 16, spd: 104, shards: 110, xp: 115, buff: "jackpot", dropCol: 0, name: { en: "Treasure Chest Beetle", zh: "秘寶金甲蟲" } }
    ],
    SECRET_SHRINES: [
      { id: "secret_chest", row: 0, x: 660, y: 1365, maxHp: 560, shards: 110, xp: 120, reward: "power", name: { en: "Hidden Lotus Chest", zh: "秘境金蓮寶箱" } },
      { id: "secret_altar", row: 1, x: 1940, y: 190, maxHp: 880, shards: 135, xp: 160, reward: "crown", name: { en: "Ancient Heart-Tree Altar", zh: "古心樹秘密祭壇" } },
      { id: "secret_vault", row: 2, x: 3040, y: 1365, maxHp: 960, shards: 165, xp: 190, reward: "vault", name: { en: "Sunken Obsidian Vault", zh: "沉沒黑曜秘庫" } }
    ]
  },
  MANA_COST: { s1: 40, s2: 50, ult: 100 },
  RIVAL_MANA_COST: { bolt: 12, s1: 38, s2: 42, ult: 85 },

  RIVAL_COUNTER_RELICS: [
    {
      id: "obsidian_carapace", cost: 230,
      name: { en: "Obsidian Carapace", zh: "黑曜石甲殼" },
      counterTag: "melee",
      apply: (rv: RivalRelicStats) => { rv.maxHp += 260; rv.hp += 260; rv.meleeResist = Math.min(0.36, rv.meleeResist + 0.14); }
    },
    {
      id: "null_petal_mantle", cost: 270,
      name: { en: "Null-Petal Mantle", zh: "噬瓣魔抗斗篷" },
      counterTag: "skill",
      apply: (rv: RivalRelicStats) => { rv.maxHp += 200; rv.hp += 200; rv.maxMp += 80; rv.mp = Math.min(rv.maxMp, rv.mp + 80); rv.skillResist = Math.min(0.36, rv.skillResist + 0.16); }
    },
    {
      id: "rift_siphon_fang", cost: 310,
      name: { en: "Rift Siphon Fang", zh: "裂隙汲取之牙" },
      counterTag: "tank",
      apply: (rv: RivalRelicStats) => { rv.atk += 20; rv.lifesteal = Math.min(0.28, rv.lifesteal + 0.14); }
    },
    {
      id: "abyssal_chrono_core", cost: 350,
      name: { en: "Abyssal Chrono Core", zh: "深淵時空核心" },
      counterTag: "mana",
      apply: (rv: RivalRelicStats) => { rv.maxMp += 110; rv.mp = Math.min(rv.maxMp, rv.mp + 110); rv.mpRegen += 4.5; rv.cdMult *= 0.86; }
    },
    {
      id: "chitin_vanguard_greaves", cost: 390,
      name: { en: "Chitin Vanguard Greaves", zh: "甲殼先鋒戰靴" },
      counterTag: "speed",
      apply: (rv: RivalRelicStats) => { rv.maxHp += 220; rv.hp += 220; rv.speed = Math.round(rv.speed * 1.13); }
    },
    {
      id: "void_sovereign_crown", cost: 470,
      name: { en: "Void Sovereign Crown", zh: "虛空蟲王之冠" },
      counterTag: "late",
      apply: (rv: RivalRelicStats) => { rv.atk += 34; rv.maxHp += 240; rv.hp += 240; rv.maxMp += 100; rv.mp = Math.min(rv.maxMp, rv.mp + 100); }
    }
  ],


  MATCH_MODES: [
    { id: "1v1", label: { en: "1v1 Classic", zh: "1v1 經典" } },
    { id: "1v2_frost", label: { en: "1v2 · Frost", zh: "1v2 冰晶王" } },
    { id: "1v2_clockwork", label: { en: "1v2 · Brass", zh: "1v2 青銅帝" } },
    { id: "1v2_solar", label: { en: "1v2 · Solar", zh: "1v2 熾日皇" } },
    { id: "1v2_trio", label: { en: "1v2 · All 3 Rotate", zh: "1v2 三界輪替" } },
    { id: "1v3_gauntlet", label: { en: "1v3 · Triple Boss", zh: "1v3 三王降臨" } },
    { id: "2v4_squad", label: { en: "2v4 · Squad Siege", zh: "2v4 雙英守城" } },
    { id: "2v5_legend", label: { en: "2v5 · Five Kings", zh: "2v5 五王傳說" } },
    { id: "3v5_vanguard", label: { en: "3v5 · Vanguard", zh: "3v5 鐵壁先鋒" } },
    { id: "4v5_sanctuary", label: { en: "4v5 · Grand Alliance", zh: "4v5 聖殿聯軍" } },
    { id: "2v7_swarm", label: { en: "2v7 · Seven Kings", zh: "2v7 七王降臨" } },
    { id: "4v7_omega", label: { en: "4v7 · Grand Seven", zh: "4v7 七王決戰" } }
  ],

  PARALLEL_KINGS: {
    frost: {
      key: "frost",
      imgKey: "frostKing",
      color: "#38bdf8",
      aura: "rgba(56, 189, 248, 0.72)",
      hpMult: 0.84, atkMult: 0.92, speed: 214, laneOffsetY: -95,
      name: { en: "Frost-Crystal Mantis King", zh: "冰晶螳螂王" },
      short: { en: "Frost King", zh: "冰晶王" },
      universe: { en: "Glacial Mirror", zh: "極冰鏡界" }
    },
    clockwork: {
      key: "clockwork",
      imgKey: "clockworkKing",
      color: "#10b981",
      aura: "rgba(16, 185, 129, 0.72)",
      hpMult: 0.96, atkMult: 0.88, speed: 186, laneOffsetY: 95,
      name: { en: "Clockwork Brass Emperor", zh: "齒輪青銅帝" },
      short: { en: "Brass Emperor", zh: "青銅帝" },
      universe: { en: "Steampunk Realm", zh: "蒸汽齒輪界" }
    },
    solar: {
      key: "solar",
      imgKey: "solarKing",
      color: "#f97316",
      aura: "rgba(249, 115, 22, 0.74)",
      hpMult: 0.90, atkMult: 1.04, speed: 210, laneOffsetY: 75,
      name: { en: "Solar Ember Sovereign", zh: "熾日獨角皇" },
      short: { en: "Solar Sovereign", zh: "熾日皇" },
      universe: { en: "Volcanic Eclipse", zh: "赤焰日蝕界" }
    },
    phantom: {
      key: "phantom",
      imgKey: "bugKingCaped",
      nativeFacing: -1,
      color: "#d946ef",
      aura: "rgba(217, 70, 239, 0.72)",
      hpMult: 0.88, atkMult: 0.90, speed: 204, laneOffsetY: -135,
      name: { en: "Abyssal Phantom Lord", zh: "紫晶幻影王" },
      short: { en: "Phantom Lord", zh: "幻影王" },
      universe: { en: "Amethyst Rift", zh: "紫晶虛界" }
    },
    venom: {
      key: "venom",
      imgKey: "venomKing",
      color: "#84cc16",
      aura: "rgba(132, 204, 22, 0.74)",
      hpMult: 0.88, atkMult: 0.96, speed: 214, laneOffsetY: 135,
      name: { en: "Venomthorn Stag Lord", zh: "毒荊鍬形王" },
      short: { en: "Venom Lord", zh: "毒荊王" },
      universe: { en: "Blighted Canopy", zh: "毒藤秘界" }
    },
    storm: {
      key: "storm",
      imgKey: "stormKing",
      color: "#eab308",
      aura: "rgba(234, 179, 8, 0.76)",
      hpMult: 0.86, atkMult: 1.02, speed: 222, laneOffsetY: -155,
      name: { en: "Thunderwing Tempest King", zh: "雷翼風暴皇" },
      short: { en: "Storm King", zh: "雷翼皇" },
      universe: { en: "Skybolt Citadel", zh: "雷雲天城" }
    }
  },

  DIFFICULTIES: [
    { id: "gentle", multHp: 0.88, multAtk: 0.85, cdMult: 1.22, xpMult: 0.9, label: { en: "Gentle AI", zh: "溫和 AI" } },
    { id: "balanced", multHp: 1.05, multAtk: 1.05, cdMult: 0.98, xpMult: 1.0, label: { en: "Balanced AI", zh: "平衡 AI" } },
    { id: "master", multHp: 1.32, multAtk: 1.28, cdMult: 0.78, xpMult: 1.18, label: { en: "Master AI", zh: "大師 AI" } }
  ],

  STATUS_SKILLS: [
    {
      id: "frost_slow", col: 0, row: 2, cd: 12, color: "#38bdf8",
      tag: { en: "Slow", zh: "緩速" },
      name: { en: "Frost Lotus Slow", zh: "極冰蓮華緩速" },
      desc: { en: "265px frost pulse: Heavy Slow (4s) + 2× Chill & light damage (12s CD).", zh: "265px 冰蓮脈衝：強力緩速 4 秒 + 2 層寒氣與傷害（冷卻12秒）。" }
    },
    {
      id: "venom_poison", col: 1, row: 2, cd: 12, color: "#84cc16",
      tag: { en: "Poison", zh: "劇毒" },
      name: { en: "Nightshade Poison", zh: "龍葵毒孢雲" },
      desc: { en: "265px spore cloud: 5s Poison DoT & -35% Enemy Heal (12s CD).", zh: "265px 毒孢雲霧：5 秒中毒持續傷害並降低敵方回復 35%（冷卻12秒）。" }
    },
    {
      id: "thorn_bleed", col: 2, row: 2, cd: 12, color: "#fb7185",
      tag: { en: "Bleed", zh: "流血" },
      name: { en: "Thorn Petal Bleed", zh: "荊棘花瓣流血" },
      desc: { en: "265px thorn ring: 5s Deep Bleed DoT + Armor Shred (+18% dmg taken, 12s CD).", zh: "265px 荊棘花環：5 秒重度流血 + 破甲（承傷 +18%，冷卻12秒）。" }
    }
  ],

  BATTLE_SPELLS: [
    {
      id: "flicker", col: 0, row: 3, cd: 16,
      name: { en: "Petal Flicker", zh: "花瓣瞬移" },
      desc: { en: "Instant blink forward in golden petals (16s CD).", zh: "化作金色花瓣瞬間位移突進（冷卻16秒）。" }
    },
    {
      id: "aegis", col: 1, row: 3, cd: 18,
      name: { en: "Sanctuary Aegis", zh: "蓮華護盾" },
      desc: { en: "Golden lotus shield for Kai + nearest Tower (18s CD).", zh: "為凱與最近蓮花塔施加金蓮護盾（冷卻18秒）。" }
    },
    {
      id: "revitalize", col: 2, row: 3, cd: 20,
      name: { en: "Dewdrop Revitalize", zh: "甘露回春" },
      desc: { en: "Summons a 5s healing lotus spring (+30% HP, 20s CD).", zh: "召喚5秒療癒蓮泉，回復30%生命（冷卻20秒）。" }
    },
    {
      id: "push", col: 3, row: 3, cd: 14,
      name: { en: "Radiant Push", zh: "慈光震退" },
      desc: { en: "Long-range sunbeam that knocks back rivals & bugs (14s CD).", zh: "釋放遠距慈光束擊退對手與蟲群（冷卻14秒）。" }
    }
  ],

  RELICS: [
    {
      id: "lotus_dew", cost: 220, col: 0, row: 0,
      name: { en: "Lotus Dew Vial", zh: "蓮露淨瓶" },
      stat: { en: "+18 Power, +55 Max MP", zh: "+18 淨化力，+55 魔力" },
      apply: (k: RelicHeroStats) => { k.atk += 18; k.maxMp += 55; k.mp = Math.min(k.maxMp, k.mp + 55); k.mpRegen += 2.5; },
      unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 18); k.maxMp = Math.max(120, k.maxMp - 55); k.mp = Math.min(k.mp, k.maxMp); k.mpRegen = Math.max(4, k.mpRegen - 2.5); }
    },
    {
      id: "bamboo_staff", cost: 290, col: 1, row: 0,
      name: { en: "Jade Bamboo Staff", zh: "翠竹法杖" },
      stat: { en: "+22% Cast Speed", zh: "+22% 施法速度" },
      apply: (k: RelicHeroStats) => { k.atkCdMult *= 0.82; },
      unapply: (k: RelicHeroStats) => { k.atkCdMult /= 0.82; }
    },
    {
      id: "sunlit_cloak", cost: 320, col: 2, row: 0,
      name: { en: "Sunlit Botanical Cloak", zh: "晨光草木披風" },
      stat: { en: "+260 Max HP", zh: "+260 最大生命" },
      apply: (k: RelicHeroStats) => { k.maxHp += 260; k.hp += 260; },
      unapply: (k: RelicHeroStats) => { k.maxHp = Math.max(400, k.maxHp - 260); k.hp = Math.min(k.hp, k.maxHp); }
    },
    {
      id: "marigold_crown", cost: 380, col: 3, row: 0,
      name: { en: "Golden Marigold Crown", zh: "金盞花冠" },
      stat: { en: "+18% Move Speed", zh: "+18% 移動速度" },
      apply: (k: RelicHeroStats) => { k.speed *= 1.18; },
      unapply: (k: RelicHeroStats) => { k.speed /= 1.18; }
    },
    {
      id: "bodhi_emblem", cost: 440, col: 0, row: 1,
      name: { en: "Bodhi Leaf Emblem", zh: "菩提葉徽章" },
      stat: { en: "+30 Power, +90 MP, -15% CD", zh: "+30 淨化力，+90 魔力，-15% 冷卻" },
      apply: (k: RelicHeroStats) => { k.atk += 30; k.cdMult *= 0.85; k.maxMp += 90; k.mp = Math.min(k.maxMp, k.mp + 90); k.mpRegen += 4; },
      unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 30); k.cdMult /= 0.85; k.maxMp = Math.max(120, k.maxMp - 90); k.mp = Math.min(k.mp, k.maxMp); k.mpRegen = Math.max(4, k.mpRegen - 4); }
    },
    {
      id: "nightshade_vial", cost: 270, col: 2, row: 2,
      name: { en: "Nightshade Spore Vial", zh: "龍葵毒孢瓶" },
      stat: { en: "+16 Power, Melee applies Poison (-35% Enemy Heal)", zh: "+16 淨化力，普攻附加毒孢（降敵方35%回復）" },
      apply: (k: RelicHeroStats) => { k.atk += 16; k.poisonMelee = true; },
      unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 16); k.poisonMelee = false; }
    },
    {
      id: "orchid_charm", cost: 500, col: 1, row: 1,
      name: { en: "Morning Star Orchid", zh: "晨星幽蘭" },
      stat: { en: "+40 Power, +280 HP", zh: "+40 淨化力，+280 生命" },
      apply: (k: RelicHeroStats) => { k.atk += 40; k.maxHp += 280; k.hp += 280; },
      unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 40); k.maxHp = Math.max(400, k.maxHp - 280); k.hp = Math.min(k.hp, k.maxHp); }
    }
  ],


  MYTHIC_RELICS: [
    {
      id: "celestial_lotus_scepter",
      recipe: ["lotus_dew", "bamboo_staff"],
      forgeFee: 160,
      cost: 670,
      activeCd: 18,
      col: 2, row: 1,
      name: { en: "Celestial Lotus Scepter", zh: "天蓮淨世權杖" },
      stat: { en: "+32 Power, +90 MP, +28% Cast Spd · Active (18s): 290px Lotus Nova (210 Dmg +180 MP)", zh: "+32 淨化力、+90 魔力、+28% 攻速 · 主動(18秒)：290px 蓮華新星（210 傷害 +180 魔力）" } ,
      apply: (k: RelicHeroStats) => { k.atk += 32; k.maxMp += 90; k.mp = Math.min(k.maxMp, k.mp + 90); k.mpRegen += 4; k.atkCdMult *= 0.78; },
      unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 32); k.maxMp = Math.max(120, k.maxMp - 90); k.mp = Math.min(k.mp, k.maxMp); k.mpRegen = Math.max(4, k.mpRegen - 4); k.atkCdMult /= 0.78; }
    },
    {
      id: "radiant_aegis_mantle",
      recipe: ["sunlit_cloak", "marigold_crown"],
      forgeFee: 180,
      cost: 880,
      activeCd: 22,
      col: 3, row: 1,
      name: { en: "Radiant Aegis Mantle", zh: "曜光聖禦法衣" },
      stat: { en: "+420 Max HP, +22% Move Spd · Active (22s): +380 Shield + 5s Haste & Cleanse", zh: "+420 生命、+22% 移速 · 主動(22秒)：+380 護盾 + 5秒疾行與淨化" },
      apply: (k: RelicHeroStats) => { k.maxHp += 420; k.hp += 420; k.speed *= 1.22; },
      unapply: (k: RelicHeroStats) => { k.maxHp = Math.max(400, k.maxHp - 420); k.hp = Math.min(k.hp, k.maxHp); k.speed /= 1.22; }
    },
    {
      id: "sovereign_bodhi_halo",
      recipe: ["bodhi_emblem", "orchid_charm"],
      forgeFee: 220,
      cost: 1160,
      activeCd: 24,
      col: 0, row: 2,
      name: { en: "Sovereign Bodhi Halo", zh: "無上菩提光環" },
      stat: { en: "+85 Power, +380 HP, +130 MP, -22% CD · Active (24s): 270px 2s Stun Pulse (240 Dmg)", zh: "+85 淨化力、+380 生命、+130 魔力、-22% 冷卻 · 主動(24秒)：270px 2秒暈眩光波（240 傷害）" },
      apply: (k: RelicHeroStats) => { k.atk += 85; k.maxHp += 380; k.hp += 380; k.maxMp += 130; k.mp = Math.min(k.maxMp, k.mp + 130); k.mpRegen += 6; k.cdMult *= 0.78; },
      unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 85); k.maxHp = Math.max(400, k.maxHp - 380); k.hp = Math.min(k.hp, k.maxHp); k.maxMp = Math.max(120, k.maxMp - 130); k.mp = Math.min(k.mp, k.maxMp); k.mpRegen = Math.max(4, k.mpRegen - 6); k.cdMult /= 0.78; }
    }
  ],

  CONSUMABLES: [
    {
      id: "pot_heal", cost: 85, maxStack: 3, col: 0, row: 0,
      name: { en: "Golden Lotus Potion", zh: "金蓮回復藥水" },
      stat: { en: "1-Use: Instant +420 HP & +150 MP", zh: "一次性：立即回復 420 生命與 150 魔力" }
    },
    {
      id: "bell_stun", cost: 115, maxStack: 2, col: 1, row: 0,
      name: { en: "Jade Bell of Stillness", zh: "靜心玉鈴（暈眩）" },
      stat: { en: "1-Use: 1.8s AoE Stun (240px) + 95 Dmg", zh: "一次性：範圍暈眩 1.8 秒（240px）+ 95 傷害" }
    },
    {
      id: "scroll_haste", cost: 95, maxStack: 3, col: 2, row: 0,
      name: { en: "Emerald Wind Scroll", zh: "翠風疾行卷軸" },
      stat: { en: "1-Use: 6s +35% Speed & Cleanse Debuffs", zh: "一次性：6 秒加速 +35% 並淨化負面狀態" }
    },
    {
      id: "vial_mana", cost: 80, maxStack: 3, col: 3, row: 0,
      name: { en: "Sapphire Mana Vial", zh: "藍晶魔力瓶" },
      stat: { en: "1-Use: Instant +240 MP & -3s Skill CDs", zh: "一次性：立即回復 240 魔力並縮短 3 秒冷卻" }
    },
    {
      id: "orb_stun", cost: 130, maxStack: 2, col: 0, row: 1,
      name: { en: "Sunburst Stun Orb", zh: "旭日定身寶珠" },
      stat: { en: "1-Use: Homing 185 Dmg + 1.3s Boss Stun", zh: "一次性：追蹤 185 傷害並暈眩蟲王 1.3 秒" }
    },
    {
      id: "lantern_ward", cost: 110, maxStack: 2, col: 1, row: 1,
      name: { en: "Sanctuary Ward Lantern", zh: "護塔明燈" },
      stat: { en: "1-Use: Reveal Bushes 8s + Heal Tower 14%", zh: "一次性：照亮草叢 8 秒並修復防禦塔 14%" }
    },
    {
      id: "spy_ward", cost: 75, maxStack: 3, col: 1, row: 1, imgKey: "spyWard",
      name: { en: "Sanctuary Spy Ward", zh: "聖殿偵察明燈" },
      stat: { en: "Place Ward to pierce Fog of War (5m life; enemy can destroy after 90s)", zh: "放置明燈驅散戰爭迷霧（持續 5 分鐘；90 秒後敵方可摧毀）" }
    }
  ],

  SKILL_UPGRADES: [
    { id: "up_s1", slot: "s1", cost: 220, maxRank: 3, col: 1, row: 0,
      name: { en: "Upgrade Lotus Ripple (S1)", zh: "強化蓮華波紋 (S1)" },
      stat: { en: "+25% Wave Damage & Width", zh: "+25% 波紋威力與範圍" }
    },
    { id: "up_s2", slot: "s2", cost: 220, maxRank: 3, col: 2, row: 0,
      name: { en: "Upgrade Petal Dash (S2)", zh: "強化花瓣突進 (S2)" },
      stat: { en: "+25% Dash Burst & Shield", zh: "+25% 突進淨化與護盾" }
    },
    { id: "up_ult", slot: "ult", cost: 300, maxRank: 3, col: 3, row: 0,
      name: { en: "Upgrade Kind Sanctuary (Ult)", zh: "強化善心聖域 (大招)" },
      stat: { en: "+30% Sanctuary Aura & Duration", zh: "+30% 聖域威力與時間" }
    }
  ],

  KINGDOM_BOOSTS: [
    { id: "boost_towers", cost: 240, col: 2, row: 1,
      name: { en: "Lotus Tower Mend", zh: "蓮花塔修復祝福" },
      stat: { en: "Restore +35% HP to Allied Towers", zh: "為我方蓮花塔回復 +35% 生命" }
    },
    { id: "boost_wave", cost: 210, col: 3, row: 1,
      name: { en: "Summon Golden Vanguard", zh: "召喚金蓮先鋒隊" },
      stat: { en: "Deploy 3 Empowered Lotus Spirits", zh: "立即派出 3 名強化蓮花精靈" }
    },
    { id: "boost_elixir", cost: 170, col: 0, row: 2,
      name: { en: "Pure Resonance Elixir", zh: "善心共鳴靈露" },
      stat: { en: "+50% HP, +65% MP & +45% Resonance", zh: "回復 50% 生命、65% 魔力與 45% 共鳴" }
    }
  ],

  APHORISMS: [
    {
      key: "rival_ko",
      tag: { en: "Rival Bug King Purified · Jing Si Aphorism", zh: "六肢蟲王淨化擊退 · 靜思語" },
      zh: "我們最強的對手不一定是別人，而可能是我們自己。",
      en: "The grandest battles we fight are rarely with the world, but with the quiet shadows within our own minds."
    },
    {
      key: "tower_down",
      tag: { en: "Obsidian Spire Purified · Jing Si Aphorism", zh: "腐化魔塔已淨化 · 靜思語" },
      zh: "有心就有福，有願就有力。",
      en: "A mindful heart invites profound blessings; a pure vow awakens boundless strength."
    },
    {
      key: "colossus",
      tag: { en: "River Colossus Purified · Lotus Blessing!", zh: "河道巨像已淨化 · 蓮華祝福！" },
      zh: "水滴雖微，漸盈大氣。",
      en: "A single drop of water whispers of the ocean; gather enough, and they will fill the deepest chalice."
    },
    {
      key: "streak",
      tag: { en: "Radiant Overdrive · Jing Si Aphorism", zh: "善光共鳴爆發 · 靜思語" },
      zh: "願要大，志要堅，氣要柔，心要細。",
      en: "Let your vision be vast and your resolve unyielding, yet keep your spirit as gentle as a breeze and your mind as clear as still water."
    },
    {
      key: "victory",
      tag: { en: "Corruption Rift Purified · Kingdom Restored", zh: "腐化裂隙已淨化 · 魔法王國重現光明" },
      zh: "不要小看自己，因為人有無限的可能。",
      en: "Never doubt the vastness within you; the human spirit is an ocean of infinite shores."
    }
  ],


  SKILL_GUIDE: [
    {
      id: "attack", key: "7 / SPC", cost: "0 MP · +12/+26 MP",
      name: { en: "Crescent Staff Combo (Melee)", zh: "蓮華連擊（近戰）" },
      desc: { en: "3-hit melee arc (100% dmg vs Towers). Every 3rd strike spins for 1.45× dmg, applies Bleed, and restores +26 MP.", zh: "三段近戰弧斬（對塔100%傷害）。第3擊旋轉1.45倍傷害、附加流血並回復+26魔力。" }
    },
    {
      id: "s1", key: "8", cost: "40 MP · 5s CD",
      name: { en: "S1 · Lotus Ripple Comet", zh: "一技能 · 金蓮彗星波" },
      desc: { en: "Fires a piercing Golden Petal Comet (540px range, 19–26px width) that slows & Burns enemies (0.30× vs Towers).", zh: "發射穿透金蓮彗星（射程540px），造成減速與灼燒效果（對塔0.30倍傷害）。" }
    },
    {
      id: "s2", key: "9", cost: "50 MP · 6.8s CD",
      name: { en: "S2 · Petal Dash & Bloom", zh: "二技能 · 花瓣突進綻放" },
      desc: { en: "Dash 166px forward with a Lotus Shield, then unleash a 115px arrival bloom that slows & applies Bleed (0.25× vs Towers).", zh: "向前突進166px並獲得護盾，落地綻放115px蓮環造成減速與流血（對塔0.25倍傷害）。" }
    },
    {
      id: "ult", key: "0", cost: "100 MP · 18.5s CD",
      name: { en: "Ult · Kind Heart Sanctuary", zh: "大招 · 慈心蓮華聖域" },
      desc: { en: "Grants a massive shield and summons a rotating 170px Sacred Lotus Mandala pulsing every 0.5s (0.20× vs Towers).", zh: "獲得高額護盾並展開170px旋轉聖蓮曼陀羅，每0.5秒脈衝淨化（對塔0.20倍傷害）。" }
    },
    {
      id: "recall", key: "1", cost: "0 MP · 12s CD",
      name: { en: "Status Debuff Skill (Slot 1)", zh: "狀態減益技能（鍵位 1）" },
      desc: { en: "Your chosen pre-match status pulse (Frost Slow, Nightshade Poison, or Thorn Bleed). Recall remains inside the Atelier Shop.", zh: "開局選擇的狀態減益脈衝（極冰緩速、龍葵劇毒或荊棘流血）。回城功能保留在法寶工坊內。" }
    },
    {
      id: "regen", key: "2", cost: "24s CD",
      name: { en: "Morning Dew Regen", zh: "晨露回復" },
      desc: { en: "Instantly restores HP & MP on the battlefield so you can stay in lane longer.", zh: "立即回復生命與魔力，延長線上續戰力。" }
    },
    {
      id: "spell", key: "3", cost: "14–20s CD",
      name: { en: "Kindness Battle Spell", zh: "慈心祝福技能" },
      desc: { en: "Your chosen pre-match blessing (Petal Flicker, Sanctuary Aegis, Dewdrop Revitalize, or Radiant Push).", zh: "開局選擇的專屬祝福（花瓣瞬移、蓮華護盾、露珠治癒或光耀衝擊）。" }
    },
    {
      id: "overdrive", key: "Q", cost: "100% Bloom",
      name: { en: "Radiant Bloom Overdrive", zh: "慈心綻放覺醒" },
      desc: { en: "At 100% Resonance, unleash 10s of Golden Overdrive: -50% MP cost, -40% CDs, +25% dmg, and empowered attacks.", zh: "共鳴滿100%時開啟10秒覺醒：魔耗減半、冷卻-40%、傷害+25%且普攻強化。" }
    },
    {
      id: "tactics", key: "PRO", cost: "Phase 3 Rules",
      name: { en: "Bushes · Tower Aggro · Progression", zh: "草叢隱匿 · 塔防仇恨 · 推塔順序" },
      desc: { en: "Hide in the 6 emerald Bushes to break AI & tower sight! Hitting Bug King under his tower draws immediate Tower Aggro. Destroy Outer → Inner towers to unlock the Rift.", zh: "躲入6處翡翠草叢可隱身脫離視野！在敵塔下攻擊蟲王會立刻吸引防禦塔仇恨；需依序淨化外塔→內塔才能解鎖黑曜裂隙。" }
    },
    {
      id: "clash", key: "ULT", cost: "VS / CO-OP",
      name: { en: "Dual-Ult VS Clash & Co-Op Twin-Ult", zh: "終極奧義對決與雙蓮合擊" },
      desc: { en: "Cast Ult near an enemy boss to trigger a Dual-Ult VS Clash — strike twice during the clash to trigger CLASH BREAK! (1.4× AoE + Stun + +25% Bloom). Casting near Sage Lin triggers a CO-OP Twin-Ult (+100 Shield).", zh: "在敵方蟲王附近施放大招會觸發「奧義對決」—對決期間攻擊兩次即可觸發「破招爆發！」（範圍傷害＋暈眩＋25%共鳴）。在林附近施放可觸發「雙蓮合擊」（+100 護盾）。" }
    },
    {
      id: "reactions", key: "FX", cost: "4 Combos",
      name: { en: "Elemental Status Reactions", zh: "元素狀態連鎖反應" },
      desc: { en: "Wet+Chill (or 3× Chill) → Freeze & 1.35× Shatter! Burn+Wet → Steam Cloud Blind. Poison+Burn → Spore Boom AoE! Vine Root/Stun + Lotus Mark → Resonant Bind (+25 MP, -1.5s S2 CD).", zh: "涉水+寒氣（或3層）→冰封與1.35倍碎裂！灼燒+涉水→熾霧致盲。中毒+灼燒→孢子爆裂範圍傷害！藤蔓/暈眩+蓮印→共鳴束縛（+25魔力、-1.5秒露閃冷卻）。" }
    }
  ],

  UI: {
    en: {
      pill: "HERO KAI · GRAND ROYAL CAUSEWAY",
      title: "Sanctuary of the Kind Heart",
      sub: "Fight close-range with Crescent Melee Slashes to restore Mana, spend MP on long-range Lotus Skills, recall to the Base Botanical Atelier to heal & upgrade, and duel the leveling 6-Limb Bug King!",
      pickSpell: "Kindness Blessing & AI Rival:",
      controls: "Touch: Left Joystick · Drag-to-Aim Skills · Recall to Base Atelier to Buy. Desktop: WASD · 7 / Space Attack · 8/9/0 Skills · 1 Recall · 2 Regen · 3 Spell · B Shop · Q Bloom · X Zoom · M/Esc Menu.",
      enterBtn: "Enter the Royal Causeway",
      scoreLabel: "Kai vs Bug King",
      purified: "Purified",
      rift: "Rift",
      shopBtn: "Atelier",
      shopTitle: "Base Botanical Upgrade Atelier",
      shopAtBaseOk: "At Base Atelier — Ready to Craft & Upgrade!",
      shopNeedBase: "Return to the Base Botanical Atelier (or Recall) to purchase upgrades.",
      shopRecallCta: "Channel Lotus Recall (1)",
      shopAtBaseLock: "At Base",
      shopWorldTag: "Tap Atelier to Shop",
      enterAtelierBtn: "Enter Atelier",
      lowMana: "Low Mana!",
      shopTabRelics: "Plant Relics",
      shopTabSkills: "Skill Ranks",
      shopTabBoosts: "Kingdom Boosts",
      tabConsumables: "Consumables",
      tabCraft: "Craft Mythic",
      craftBtn: "Craft",
      needMats: "Need 2 Relics",
      craftedTag: "MYTHIC FORGED!",
      invTitle: "6-Slot Inventory (Click Sell at Base for +70%✨)",
      invFull: "6/6 Slots Full! Sell an item first.",
      sellBtn: "Sell",
      trackCalm: "♫ Track 1: Sanctuary Calm",
      trackBattle: "♫ Track 2: Arena Battle",
      stunnedTag: "STUNNED!",
      annParallelKo: "Parallel Bug King Purified!",
      annParallelArrive: "Parallel Rift Surge: New Challenger!",
      owned: "Owned",
      maxed: "Max",
      overdriveLabel: "Bloom",
      overdriveReady: "BLOOM! (Q)",
      overdriveActive: "BLOOMING!",
      recalling: "Channeling Lotus Recall...",
      shielded: "Minion Shield",
      annFirst: "FIRST PURIFICATION!",
      annStreak: "UNSTOPPABLE KINDNESS!",
      annTower: "OBSIDIAN SPIRE CLEANSED · SUNLIT BLOOM ADVANCES!",
      annColossus: "LOTUS BLESSING AWAKENED!",
      annOverdrive: "RADIANT BLOOMING OVERDRIVE!",
      annRivalLvl: "BUG KING EVOLVED!",
      colossusReady: "River Colossus Active!",
      bugKingName: "AI Rival · 6-Limb Bug King",
      colossusName: "Grand Corruption Colossus",
      cancelCast: "Cancel",
      swarmLock: "Minion",
      bossLock: "Hero",
      joyFixed: "Joystick: Fixed",
      joyFloat: "Joystick: Float",
      calmOn: "Calm Mode: On",
      calmOff: "Calm Mode: Off",
      soundOn: "Sound: On",
      soundOff: "Sound: Off",
      musicOn: "Music: On",
      musicOff: "Music: Off",
      pause: "Menu",
      lore: "Jing Si",
      pauseTitle: "Sanctuary Menu & Settings",
      pauseSub: "Adjust language, controls, or accessibility anytime.",
      resumeBtn: "Resume Showdown",
      restartBtn: "Restart Match",
      loreTitle: "Jing Si Purification Milestones",
      loreSub: "Authentic bilingual Jing Si Aphorisms unlocked during your duel.",
      closeBtn: "Close",
      victoryTitle: "Kind Heart Victory!",
      victorySub: "You outplayed the leveling 6-Limb Bug King AI Hero and transformed the Obsidian Rift into golden butterflies!",
      defeatTitle: "Sanctuary Rest Needed",
      defeatSub: "The Heart Crystal dimmed, yet every fall is a seed of wisdom. Challenge the Bug King again!",
      playAgain: "Play Again",
      minimapLabel: "ROYAL CAUSEWAY · BASE ATELIER",
      respawning: "Returning to Sanctuary...",
      rivalRespawn: "Bug King Purified!",
      rivalBack: "Bug King Returned!",
      rivalRecalling: "Bug King Recalling...",
      rivalInterrupted: "Recall Interrupted!",
      rivalForged: "Bug King forged",
      lastHitTag: "LAST HIT!",
      lastHitsLabel: "LH",
      towerDanger: "TOWER LOCK!",
      orientAuto: "View: Auto",
      orientPortrait: "View: Portrait",
      orientLandscape: "View: Landscape",
      statusPoison: "POISON",
      statusBurn: "BURN",
      statusBleed: "BLEED",
      statusCleansed: "CLEANSED!",
      secretDiscovered: "SECRET FOUND!",
      secretClaimed: "SECRET TREASURE CLAIMED!",
      neutralBuffSpeed: "Golden Dew Speed Buff!",
      neutralBuffVit: "Jade Vitality Buff!",
      neutralBuffMana: "Azure Mana Buff!",
      neutralBuffJackpot: "TREASURE JACKPOT!",
      skillsBtn: "? Skills",
      skillsTitle: "Hero Kai · Skill & Tactical Codex",
      skillsSub: "Tap or drag-to-aim on mobile. Hover any button on desktop for quick stats.",
      skillsClose: "Got It!",
      tagRecall: "Recall",
      tagRegen: "Regen",
      tagSpell: "Spell",
      tagWave: "Wave",
      tagDash: "Dash",
      tagUlt: "Ult",
      tagHit: "Hit",
      orientAutoShort: "View: Auto",
      orientPortraitShort: "Portrait",
      orientLandscapeShort: "Landscape",
      mvpGradeLabel: "Kindness Grade",
      mvpKda: "K / D / Purified",
      mvpLhPct: "Last-Hit %",
      mvpObj: "Camps & Shrines",
      mvpTowerDmg: "Tower & Rift Dmg",
      toastTag: "Jing Si Aphorism",
      terrainWet: "🌊 River Drag -28%",
      terrainMud: "🟤 Muddy Bog -22%",
      terrainRapids: "🌊 Rapids Current",
      terrainRoad: "✨ Royal Stride +10%",
      terrainVoid: "☠ Void Haze (-25% MP)",
      terrainTide: "💧 River Tide Blessing",
      terrainBreeze: "🍃 Tailwind +35%",
      terrainAmbush: "🌿 Ambush Ready +20%",
      popSteam: "STEAM! BURN EXTINGUISHED",
      popFrostbite: "FROSTBITTEN!",
      popTideSurge: "TIDE SURGE!",
      popAmbush: "AMBUSH! +20%",
      popDewBerry: "+120 HP +45 MP",
      popTailwind: "TAILWIND +35%!",
      popVault: "VAULT!",
      annRiverShrine: "RIVER SHRINE BLESSING · WATER WALKING & VISION!",
      shrineLabel: "River Shrine",
      dewBudLabel: "Dew Fruit",
      breezeLabel: "Breeze Rune",
      ventPurified: "LOTUS VENT CLEANSED!",
      ultClash: "ULTIMATE CLASH!",
      popLotusMark: "LOTUS DETONATE! -1.5s S2",
      popClutchParry: "CLUTCH PARRY!",
      popShutdown: "SHUTDOWN! +40✨",
      popSupernova: "PETAL SUPERNOVA!",
      annQuadra: "QUADRA PURIFICATION!",
      annPenta: "PENTA SANCTUARY LEGEND!",
      partnerName: "Sage Lin",
      stanceGuard: "Guard (Z)",
      stancePush: "Push (C)",
      stanceHunt: "Hunt (V)",
      popRooted: "VINE ROOTED!",
      popPartnerShield: "BAMBOO AEGIS!",
      popPhantomMend: "PHANTOM MEND!",
      annPartnerUlt: "SAGE LIN · GRAND BODHI SANCTUARY!",
      mvpClearTime: "Match Time",
      mvpBreakdown: "Boss Purifications",
      mvpPartnerAssists: "Partner Assists",
      comicClash: "CLASH!!",
      comicClashBreak: "CLASH BREAK!!",
      comicTwinBloom: "TWIN BLOOM!!",
      comicParry: "PARRY!!",
      comicLotusBreak: "LOTUS BREAK!!",
      comicShatter: "SHATTER!!",
      comicSteam: "STEAM!!",
      comicSporeBoom: "SPORE BOOM!!",
      comicBind: "RESONANT BIND!!",
      comicCrit: "CRIT!!",
      statusChill: "Chill",
      statusFreeze: "Frozen",
      statusChrono: "Chrono",
      statusSilence: "Silenced",
      statusShred: "Shred",
      statusBlind: "Steam Blind",
      popSilenced: "SILENCED!",
      popFrozen: "FROZEN!",
      clashTapHint: "⚡ STRIKE TO CLASH BREAK!",
      coopBadge: "CO-OP!",
      mapLabel: "Map:",
      zoomNormal: "Camera: 1.0×",
      zoomWide: "Camera: 0.85×",
      allyIronwood: "Ironwood",
      allySunpetal: "Sunpetal",
      popTaunt: "IRON TAUNT!",
      popBarkShield: "BARK BULWARK!",
      popArrowRain: "ARROW RAIN!",
      annIronwoodUlt: "IRONWOOD · WORLD-TREE BASTION!",
      annSunpetalUlt: "SUNPETAL · DAWNSTAR ARROW RAIN!",
      laneOuterRequired: "Destroy Lane Outer Tower First!",
      changeSetupBtn: "Change Mode / Map",
      resumeMatchBtn: "Resume Current Match",
      restartSameBtn: "Restart Same Match",
      secMap: "1. Arena Map",
      secMode: "2. Battle Mode & Bug Count",
      secDiffView: "3. AI Difficulty & Screen View",
      secSpell: "4. Kindness Battle Spell",
      secAudioCam: "Audio & Camera",
      secControlsDisp: "Controls & Display",
      currentBattleTag: "ACTIVE BATTLE",
      popVenomLeap: "VENOM LEAP!",
      popStormBlink: "VOLT BLINK!",
      aiHpLabel: "AI Enemy HP",
      aiHpNote: "Scales enemy Bug Kings, minions & Colossus live (70%–200%).",
      aiHpDefaultTag: "Default",
      keybindsBtn: "Keyboard Shortcuts",
      keybindsTitle: "Keyboard Shortcut Settings",
      keybindsSub: "Click any shortcut button, then press a new key. Press Esc to cancel; duplicate keys swap automatically.",
      keybindsPressKey: "Press key…",
      keybindsResetBtn: "Reset Defaults",
      keybindsDoneBtn: "Done",
      keybindsSaved: "Shortcut updated:",
      keybindsSwapped: "Swapped with",
      keybindsResetDone: "All shortcuts restored to default.",
      keybindsCancelled: "Rebind cancelled.",
      keybindsInvalid: "That key cannot be bound. Try another key.",
      stanceGuardName: "Guard",
      stancePushName: "Push",
      stanceHuntName: "Hunt",
      secStatusSkill: "4. Status Skill (Slot 1)",
      secSpellNew: "5. Kindness Battle Spell (Slot 3)",
      allEnemyTowersRequired: "Destroy ALL Enemy Towers First!",
      baseDefenseWarn: "⚠️ BASE STRONG DEFENSE!",
      allyBaseDefense: "SANCTUARY DEFENSE!",
      fullscreenOn: "Fullscreen: On",
      fullscreenOff: "Fullscreen: Off",
      fullscreenIosTip: "Immersive Fullscreen On · Safari Share → Add to Home Screen for edge-to-edge mode",
      invDragHint: "Drag to swap · Click key badge to rebind · Sell at Base (+70%✨)",
      invPressKeyPrefix: "Press key for Slot",
      invEscCancel: "(Esc to cancel)",
      invKeysBtn: "⌨ Keys",
      hudInvEditOn: "Tap any slot (1–6) to rebind key · Esc to exit",
      popFrostSlow: "FROST SLOW!",
      popVenomPoison: "VENOM POISON!",
      popThornBleed: "THORN BLEED!"
    },
    zh: {
      pill: "英雄凱 · 皇家蓮華大道對決",
      title: "善心淨化聖殿",
      sub: "以近戰淨化斬擊恢復魔力，消耗魔力施放遠程蓮華技能！適時回城至基地「植物法寶工坊」回血回魔並採購強化，與同步升級的六肢蟲王展開熱血對決。",
      pickSpell: "選擇善心祝福與 AI 難度：",
      controls: "觸控：左側搖桿 · 拖曳瞄準技能 · 回基地法寶工坊購買。鍵盤：WASD · 7 / 空白鍵普攻 · 8/9/0 技能 · 1 回城 · 2 回血 · 3 祝福 · B 商店 · Q 綻放 · X 鏡頭 · M/Esc 選單。",
      enterBtn: "踏入皇家蓮華大道",
      scoreLabel: "凱 vs 蟲王",
      purified: "已淨化",
      rift: "裂隙",
      shopBtn: "法寶閣",
      shopTitle: "基地植物法寶與技能工坊",
      shopAtBaseOk: "已抵達基地法寶工坊 — 可立即採購與強化！",
      shopNeedBase: "請返回基地「植物法寶工坊」（或按回城鍵）即可購買裝備與升級。",
      shopRecallCta: "詠唱蓮華回城 (1)",
      shopAtBaseLock: "限基地",
      shopWorldTag: "點擊法寶閣進入商店",
      enterAtelierBtn: "進入法寶閣",
      lowMana: "魔力不足！",
      shopTabRelics: "植物法寶",
      shopTabSkills: "技能強化",
      shopTabBoosts: "王國祝福",
      tabConsumables: "消耗品",
      tabCraft: "鍛造神裝",
      craftBtn: "鍛造",
      needMats: "缺基礎聖物",
      craftedTag: "神裝鍛造完成！",
      invTitle: "六格道具欄（回基地可 70%✨ 出售）",
      invFull: "六格已滿！請先出售一件道具。",
      sellBtn: "出售",
      trackCalm: "♫ 曲目 1：靜心聖域",
      trackBattle: "♫ 曲目 2：熱血競技場",
      stunnedTag: "暈眩！",
      annParallelKo: "平行宇宙蟲王已淨化！",
      annParallelArrive: "平行裂縫波動：新蟲王降臨！",
      owned: "已裝備",
      maxed: "滿級",
      overdriveLabel: "共鳴",
      overdriveReady: "綻放覺醒 (Q)",
      overdriveActive: "綻放中！",
      recalling: "詠唱蓮華回城中...",
      shielded: "需小兵破盾",
      annFirst: "首次淨化成功！",
      annStreak: "善心無雙連勝！",
      annTower: "腐化魔塔已淨化 · 陽光聖域向前綻放！",
      annColossus: "河道蓮華祝福降臨！",
      annOverdrive: "善心綻放覺醒！",
      annRivalLvl: "六肢蟲王升級強化！",
      colossusReady: "河道巨像現身！",
      bugKingName: "敵方英雄 · 六肢蟲王",
      colossusName: "河道腐化巨像",
      cancelCast: "取消",
      swarmLock: "鎖小兵",
      bossLock: "鎖英雄",
      joyFixed: "搖桿：固定",
      joyFloat: "搖桿：浮動",
      calmOn: "舒緩模式：開",
      calmOff: "舒緩模式：關",
      soundOn: "音效：開",
      soundOff: "音效：關",
      musicOn: "音樂：開",
      musicOff: "音樂：關",
      pause: "選單",
      lore: "靜思語",
      pauseTitle: "聖殿選單與設定",
      pauseSub: "隨時調整語言、搖桿模式與舒緩視覺。",
      resumeBtn: "繼續對決",
      restartBtn: "重新開始",
      loreTitle: "靜思語淨化里程碑",
      loreSub: "隨對決與淨化里程碑逐步解鎖雙語靜思語祝福。",
      closeBtn: "關閉",
      victoryTitle: "善心淨化大獲全勝！",
      victorySub: "你擊退了同步成長的六肢蟲王並將腐化裂隙化為滿天金蝶，魔法王國重綻生機！",
      defeatTitle: "聖心暫歇，重整再戰",
      defeatSub: "聖心水晶暫時黯淡，不經一事不長一智，再次挑戰六肢蟲王！",
      playAgain: "再戰一場",
      minimapLabel: "皇家大道 · 基地法寶閣",
      respawning: "回歸聖泉重聚中...",
      rivalRespawn: "六肢蟲王已淨化！",
      rivalBack: "六肢蟲王重返戰場！",
      rivalRecalling: "六肢蟲王詠唱回城中...",
      rivalInterrupted: "回城被打斷！",
      rivalForged: "六肢蟲王鍛造了",
      lastHitTag: "尾刀加成！",
      lastHitsLabel: "尾刀",
      towerDanger: "防禦塔鎖定！",
      orientAuto: "畫面：自動",
      orientPortrait: "畫面：直向",
      orientLandscape: "畫面：橫向",
      statusPoison: "中毒",
      statusBurn: "灼燒",
      statusBleed: "流血",
      statusCleansed: "淨化驅散！",
      secretDiscovered: "發現隱藏秘寶！",
      secretClaimed: "奪得秘境傳承！",
      neutralBuffSpeed: "金露疾行祝福！",
      neutralBuffVit: "翡翠生機護盾！",
      neutralBuffMana: "藍晶魔力湧泉！",
      neutralBuffJackpot: "秘寶金幣爆發！",
      skillsBtn: "? 技能",
      skillsTitle: "英雄凱 · 技能與戰術圖鑑",
      skillsSub: "手機點擊或拖曳瞄準技能；電腦版滑鼠懸停按鈕即可查看說明。",
      skillsClose: "我知道了！",
      tagRecall: "回城",
      tagRegen: "回血",
      tagSpell: "祝福",
      tagWave: "蓮波",
      tagDash: "露閃",
      tagUlt: "大招",
      tagHit: "普攻",
      orientAutoShort: "畫面：自動",
      orientPortraitShort: "直向",
      orientLandscapeShort: "橫向",
      mvpGradeLabel: "慈心評級",
      mvpKda: "擊退 / 撤退 / 淨化",
      mvpLhPct: "尾刀率",
      mvpObj: "野怪與秘壇",
      mvpTowerDmg: "推塔傷害",
      toastTag: "靜思語祝福",
      terrainWet: "🌊 涉水減速 -28%",
      terrainMud: "🟤 泥濘濕地 -22%",
      terrainRapids: "🌊 急流推移",
      terrainRoad: "✨ 蓮華大道 +10%",
      terrainVoid: "☠ 虛空瘴氣 (-25%回魔)",
      terrainTide: "💧 河神疾行祝福",
      terrainBreeze: "🍃 翠風疾行 +35%",
      terrainAmbush: "🌿 草叢突襲就緒 +20%",
      popSteam: "水霧消焰！",
      popFrostbite: "水域冰封！",
      popTideSurge: "水波加速！",
      popAmbush: "草叢突襲！+20%",
      popDewBerry: "+120 生命 +45 魔力",
      popTailwind: "翠風加速 +35%！",
      popVault: "飛躍！",
      annRiverShrine: "河神祭壇啟動 · 踏水疾行與全視野！",
      shrineLabel: "河神祭壇",
      dewBudLabel: "甘露果叢",
      breezeLabel: "疾風符紋",
      ventPurified: "虛空裂口已淨化！",
      ultClash: "終極奧義對決！",
      popLotusMark: "蓮印引爆！-1.5秒露閃",
      popClutchParry: "完美招架！",
      popShutdown: "終結強敵！+40✨",
      popSupernova: "花瓣超新星！",
      annQuadra: "四重淨化！",
      annPenta: "五連淨土傳奇！",
      partnerName: "蓮竹行者·林",
      stanceGuard: "護衛 (Z)",
      stancePush: "推進 (C)",
      stanceHunt: "野區 (V)",
      popRooted: "藤蔓禁錮！",
      popPartnerShield: "翠竹護盾！",
      popPhantomMend: "幻影治癒！",
      annPartnerUlt: "蓮竹行者 · 大菩提結界！",
      mvpClearTime: "通關時間",
      mvpBreakdown: "蟲王淨化戰績",
      mvpPartnerAssists: "夥伴助攻",
      comicClash: "奧義對決！！",
      comicClashBreak: "破招爆發！！",
      comicTwinBloom: "雙蓮合擊！！",
      comicParry: "完美格擋！！",
      comicLotusBreak: "蓮印引爆！！",
      comicShatter: "極冰碎裂！！",
      comicSteam: "熾霧致盲！！",
      comicSporeBoom: "孢子爆裂！！",
      comicBind: "共鳴束縛！！",
      comicCrit: "淨化暴擊！！",
      statusChill: "寒氣",
      statusFreeze: "冰封",
      statusChrono: "時滯",
      statusSilence: "沉默",
      statusShred: "破甲",
      statusBlind: "霧盲",
      popSilenced: "技能沉默！",
      popFrozen: "極冰凍結！",
      clashTapHint: "⚡ 攻擊觸發破招！",
      coopBadge: "合擊！",
      mapLabel: "地圖：",
      zoomNormal: "鏡頭：1.0×",
      zoomWide: "鏡頭：0.85×",
      allyIronwood: "鐵木先鋒",
      allySunpetal: "日瓣射手",
      popTaunt: "鐵木嘲諷！",
      popBarkShield: "樹皮壁壘！",
      popArrowRain: "晨星箭雨！",
      annIronwoodUlt: "鐵木先鋒 · 古木巨樹壁壘！",
      annSunpetalUlt: "日瓣射手 · 晨星金箭雨！",
      laneOuterRequired: "請先淨化此路外塔！",
      changeSetupBtn: "切換模式與地圖",
      resumeMatchBtn: "返回目前戰局",
      restartSameBtn: "重開同場對決",
      secMap: "1. 選擇戰場地圖",
      secMode: "2. 選擇模式與蟲王數量",
      secDiffView: "3. AI 難度與畫面方向",
      secSpell: "4. 選擇慈心祝福技能",
      secAudioCam: "音效與鏡頭",
      secControlsDisp: "操控與顯示設定",
      currentBattleTag: "目前戰局",
      popVenomLeap: "毒荊飛躍！",
      popStormBlink: "雷影瞬閃！",
      aiHpLabel: "AI 敵方血量",
      aiHpNote: "即時調整敵方蟲王、小兵與河道巨像生命（70%–200%）。",
      aiHpDefaultTag: "預設",
      keybindsBtn: "鍵盤快捷鍵設定",
      keybindsTitle: "鍵盤快捷鍵設定",
      keybindsSub: "點擊任一按鍵按鈕後按下新按鍵即可更換。按 Esc 取消；重複按鍵會自動互換。",
      keybindsPressKey: "請按鍵…",
      keybindsResetBtn: "恢復預設",
      keybindsDoneBtn: "完成",
      keybindsSaved: "已更新快捷鍵：",
      keybindsSwapped: "已互換按鍵：",
      keybindsResetDone: "已恢復所有預設快捷鍵。",
      keybindsCancelled: "已取消變更。",
      keybindsInvalid: "此按鍵無法綁定，請選擇其他按鍵。",
      stanceGuardName: "護衛",
      stancePushName: "推進",
      stanceHuntName: "野區",
      secStatusSkill: "4. 狀態減益技能（鍵位 1）",
      secSpellNew: "5. 慈心祝福技能（鍵位 3）",
      allEnemyTowersRequired: "請先淨化全部敵方防禦塔！",
      baseDefenseWarn: "⚠️ 主堡強力防衛！",
      allyBaseDefense: "聖殿主堡反擊！",
      fullscreenOn: "全螢幕：開",
      fullscreenOff: "全螢幕：關",
      fullscreenIosTip: "已開啟極簡全螢幕介面 · iPhone 可由 Safari 分享 → 加入主畫面享真全螢幕",
      invDragHint: "拖曳可調換位置 · 點擊按鍵可改快捷鍵 · 基地可 70%✨ 出售",
      invPressKeyPrefix: "請按下道具欄快捷鍵",
      invEscCancel: "（Esc 取消）",
      invKeysBtn: "⌨ 快捷鍵",
      hudInvEditOn: "點擊任一道具格即可設定快捷鍵 · Esc 離開",
      popFrostSlow: "極冰緩速！",
      popVenomPoison: "龍葵劇毒！",
      popThornBleed: "荊棘流血！"
    }
  }
};

export {};
