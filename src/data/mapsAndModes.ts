/** Arena Maps, Default World Config, Match Modes & Difficulties (v8.58.0) */

export const MAPS = {
  royal_causeway_modular: {
    id: "royal_causeway_modular",
    useTilemap: true,
    W: 3840,
    H: 2160,
    LANE_Y: 1080,
    lanes: [1080],
    defaultZoom: 0.95,
    tiles: null,
    label: { en: "Royal Causeway · Imperial Elegance", zh: "皇家大道 · 帝王雅韻" },
    minimapLabel: { en: "ROYAL CAUSEWAY", zh: "皇家大道" },
    modularBadge: { en: "1-LANE", zh: "單線大道" },
    HEART: { x: 410, y: 1085, r: 74, maxHp: 7200 },
    RIFT: { x: 3455, y: 1075, r: 76, maxHp: 7200 },
    SHOP_ZONE: { x: 785, y: 790, r: 175 },
    COLOSSUS_PIT: { x: 2260, y: 340, r: 115 },
    RELIC_BOSS_PIT: { x: 1560, y: 1540, r: 108 },
    ALLIED_TOWERS: [
      { id: "mrc_ally_inner", lane: 0, requires: "mrc_ally_outer", x: 1135, y: 1080, r: 46, maxHp: 5200 },
      { id: "mrc_ally_outer", lane: 0, requires: null, x: 1495, y: 1080, r: 46, maxHp: 4200 }
    ],
    ENEMY_TOWERS: [
      { id: "mrc_enemy_outer", lane: 0, requires: null, x: 2365, y: 1080, r: 46, maxHp: 4200 },
      { id: "mrc_enemy_inner", lane: 0, requires: "mrc_enemy_outer", x: 2725, y: 1080, r: 46, maxHp: 5200 }
    ],
    BUSHES: [
      { x: 1320, y: 760, r: 74 },
      { x: 1140, y: 1410, r: 74 },
      { x: 2480, y: 810, r: 74 },
      { x: 2510, y: 1380, r: 74 }
    ],
    NEUTRAL_CAMPS: [
      { id: "mrc_crab", row: 0, x: 1110, y: 420, maxHp: 520, atk: 18, spd: 82, shards: 55, xp: 65, buff: "speed", dropCol: 0, name: { en: "Crystal Dew Crab", zh: "水晶露蟹" } },
      { id: "mrc_golem", row: 1, x: 1260, y: 1680, maxHp: 820, atk: 26, spd: 64, shards: 70, xp: 85, buff: "vitality", dropCol: 1, name: { en: "Mossy Stone Golem", zh: "青苔石像" } },
      { id: "mrc_deer", row: 2, x: 2380, y: 1680, maxHp: 640, atk: 22, spd: 96, shards: 65, xp: 78, buff: "mana", dropCol: 2, name: { en: "Forest Spirit Deer", zh: "森林靈鹿" } },
      { id: "mrc_beetle", row: 3, x: 2320, y: 620, maxHp: 720, atk: 18, spd: 104, shards: 105, xp: 110, buff: "jackpot", dropCol: 0, name: { en: "Gold Chest Beetle", zh: "黃金秘寶甲蟲" } }
    ]
  },
  sanctuary_valley_modular: {
    id: "sanctuary_valley_modular",
    useTilemap: true,
    W: 5120,
    H: 2880,
    LANE_Y: 1440,
    lanes: [560, 2320],
    defaultZoom: 0.85,
    tiles: null,
    label: { en: "Sanctuary Valley · Sylvan Elegance", zh: "聖殿雙谷 · 秘境雅韻" },
    minimapLabel: { en: "SANCTUARY VALLEY", zh: "聖殿雙谷" },
    modularBadge: { en: "2-LANE", zh: "雙線秘谷" },
    HEART: { x: 535, y: 1440, r: 78, maxHp: 8400 },
    RIFT: { x: 4660, y: 1440, r: 80, maxHp: 8400 },
    SHOP_ZONE: { x: 740, y: 1287, r: 175 },
    COLOSSUS_PIT: { x: 2560, y: 1440, r: 135 },
    RELIC_BOSS_PIT: { x: 2560, y: 2320, r: 116 },
    ALLIED_TOWERS: [
      { id: "msv_ally_n_inner", lane: 0, requires: "msv_ally_n_outer", x: 1380, y: 622, r: 46, maxHp: 5200 },
      { id: "msv_ally_n_outer", lane: 0, requires: null, x: 2320, y: 560, r: 46, maxHp: 4200 },
      { id: "msv_ally_s_inner", lane: 1, requires: "msv_ally_s_outer", x: 1135, y: 2065, r: 46, maxHp: 5200 },
      { id: "msv_ally_s_outer", lane: 1, requires: null, x: 1760, y: 2320, r: 46, maxHp: 4200 }
    ],
    ENEMY_TOWERS: [
      { id: "msv_enemy_n_outer", lane: 0, requires: null, x: 2800, y: 560, r: 46, maxHp: 4200 },
      { id: "msv_enemy_n_inner", lane: 0, requires: "msv_enemy_n_outer", x: 3740, y: 622, r: 46, maxHp: 5200 },
      { id: "msv_enemy_s_outer", lane: 1, requires: null, x: 2880, y: 2320, r: 46, maxHp: 4200 },
      { id: "msv_enemy_s_inner", lane: 1, requires: "msv_enemy_s_outer", x: 3805, y: 2065, r: 46, maxHp: 5200 }
    ],
    BUSHES: [
      { x: 1280, y: 920, r: 78 },
      { x: 1280, y: 1960, r: 78 },
      { x: 3840, y: 920, r: 78 },
      { x: 3840, y: 1960, r: 78 }
    ],
    NEUTRAL_CAMPS: [
      { id: "msv_crab_n", row: 0, x: 1580, y: 960, maxHp: 560, atk: 20, spd: 86, shards: 60, xp: 70, buff: "speed", dropCol: 0, name: { en: "Valley Dew Crab", zh: "山谷露蟹" } },
      { id: "msv_golem_nw", row: 1, x: 1660, y: 1440, maxHp: 880, atk: 28, spd: 66, shards: 75, xp: 90, buff: "vitality", dropCol: 1, name: { en: "Sanctuary Golem", zh: "聖殿石像" } },
      { id: "msv_deer_sw", row: 2, x: 2560, y: 880, maxHp: 680, atk: 24, spd: 98, shards: 70, xp: 85, buff: "mana", dropCol: 2, name: { en: "Valley Spirit Deer", zh: "幽谷靈鹿" } },
      { id: "msv_beetle_s", row: 3, x: 1680, y: 1920, maxHp: 760, atk: 20, spd: 106, shards: 115, xp: 120, buff: "jackpot", dropCol: 0, name: { en: "Golden Valley Beetle", zh: "黃金幽谷甲蟲" } },
      { id: "msv_golem_ne", row: 1, x: 3520, y: 1060, maxHp: 940, atk: 32, spd: 68, shards: 80, xp: 98, buff: "vitality", dropCol: 1, name: { en: "Obsidian Guard Golem", zh: "黑曜守衛石像" } },
      { id: "msv_deer_se", row: 2, x: 3480, y: 1860, maxHp: 740, atk: 26, spd: 100, shards: 75, xp: 90, buff: "mana", dropCol: 2, name: { en: "Twilight Spirit Stag", zh: "暮光靈鹿" } }
    ]
  },
  luminous_mire_modular: {
    id: "luminous_mire_modular",
    useTilemap: true,
    W: 4200,
    H: 2360,
    LANE_Y: 1180,
    lanes: [690, 1670],
    defaultZoom: 0.90,
    tiles: null,
    label: { en: "Luminous Mire · Whispering Fen", zh: "螢光迷沼 · 秘境濕地" },
    minimapLabel: { en: "LUMINOUS MIRE", zh: "螢光迷沼" },
    modularBadge: { en: "2-LANE · STEALTH", zh: "雙線·潛行" },
    HEART: { x: 588, y: 1245, r: 76, maxHp: 7800 },
    RIFT: { x: 3770, y: 1180, r: 78, maxHp: 7800 },
    SHOP_ZONE: { x: 704, y: 984, r: 165 },
    COLOSSUS_PIT: { x: 2100, y: 1180, r: 120 },
    RELIC_BOSS_PIT: { x: 2100, y: 335, r: 106 },
    ALLIED_TOWERS: [
      { id: "lm_ally_top_in", lane: 0, requires: "lm_ally_top_out", x: 1120, y: 690, r: 46, maxHp: 5200 },
      { id: "lm_ally_top_out", lane: 0, requires: null, x: 1620, y: 690, r: 46, maxHp: 4200 },
      { id: "lm_ally_bot_in", lane: 1, requires: "lm_ally_bot_out", x: 1120, y: 1670, r: 46, maxHp: 5200 },
      { id: "lm_ally_bot_out", lane: 1, requires: null, x: 1620, y: 1670, r: 46, maxHp: 4200 }
    ],
    ENEMY_TOWERS: [
      { id: "lm_enemy_top_out", lane: 0, requires: null, x: 2580, y: 690, r: 46, maxHp: 4200 },
      { id: "lm_enemy_top_in", lane: 0, requires: "lm_enemy_top_out", x: 3080, y: 690, r: 46, maxHp: 5200 },
      { id: "lm_enemy_bot_out", lane: 1, requires: null, x: 2580, y: 1670, r: 46, maxHp: 4200 },
      { id: "lm_enemy_bot_in", lane: 1, requires: "lm_enemy_bot_out", x: 3080, y: 1670, r: 46, maxHp: 5200 }
    ],
    BUSHES: [
      { x: 1180, y: 575, r: 78 },
      { x: 1640, y: 575, r: 80 },
      { x: 2560, y: 575, r: 80 },
      { x: 3020, y: 575, r: 78 },
      { x: 1180, y: 1785, r: 78 },
      { x: 1640, y: 1785, r: 80 },
      { x: 2560, y: 1785, r: 80 },
      { x: 3020, y: 1785, r: 78 },
      { x: 1160, y: 1180, r: 84 },
      { x: 1580, y: 1040, r: 80 },
      { x: 1580, y: 1320, r: 80 },
      { x: 2620, y: 1040, r: 80 },
      { x: 2620, y: 1320, r: 80 },
      { x: 3040, y: 1180, r: 84 }
    ],
    NEUTRAL_CAMPS: [
      { id: "lm_crab", row: 0, x: 1380, y: 950, maxHp: 540, atk: 19, spd: 84, shards: 58, xp: 68, buff: "speed", dropCol: 0, name: { en: "Luminous Fen Crab", zh: "螢光沼蟹" } },
      { id: "lm_golem", row: 1, x: 1380, y: 1410, maxHp: 840, atk: 27, spd: 64, shards: 74, xp: 88, buff: "vitality", dropCol: 1, name: { en: "Peat Moss Golem", zh: "泥苔石像" } },
      { id: "lm_deer", row: 2, x: 2820, y: 950, maxHp: 660, atk: 23, spd: 96, shards: 68, xp: 80, buff: "mana", dropCol: 2, name: { en: "Whispering Marsh Stag", zh: "迷沼靈鹿" } },
      { id: "lm_beetle", row: 3, x: 2820, y: 1410, maxHp: 740, atk: 19, spd: 104, shards: 110, xp: 115, buff: "jackpot", dropCol: 0, name: { en: "Glowcap Amber Beetle", zh: "螢菇琥珀甲蟲" } }
    ]
  },
  sakura_shrine_modular: {
    id: "sakura_shrine_modular",
    useTilemap: true,
    W: 3840,
    H: 2160,
    LANE_Y: 1110,
    lanes: [480, 1110, 1820],
    defaultZoom: 0.90,
    tiles: null,
    label: { en: "Sakura Shrine · Kyoto Elegance", zh: "櫻蓮古社 · 京都雅境" },
    minimapLabel: { en: "SAKURA SHRINE", zh: "櫻蓮古社" },
    modularBadge: { en: "3-LANE", zh: "三線古社" },
    aiAdvantage: {
      enabled: true,
      hpMult: 1.12,
      atkMult: 1.10,
      spdMult: 1.08,
      xpMult: 1.12,
      waveCadenceMult: 0.90,
      enemyWardCdMult: 0.75,
      maxEnemyWards: 3,
      playerVisionMult: 0.90,
      badge: { en: "AI ADV", zh: "AI 優勢" }
    },
    HEART: { x: 475, y: 1080, r: 76, maxHp: 7400 },
    RIFT: { x: 3345, y: 1080, r: 80, maxHp: 8800 },
    SHOP_ZONE: { x: 740, y: 460, r: 235 },
    COLOSSUS_PIT: { x: 1920, y: 1455, r: 128 },
    RELIC_BOSS_PIT: { x: 1920, y: 695, r: 112 },
    ALLIED_TOWERS: [
      { id: "ske_a_mid_in", x: 935, y: 1110, lane: 1, requires: "ske_a_mid_out", maxHp: 2200, range: 350, atk: 125, cd: 1.22, name: { en: "Mid Inner Shrine", zh: "中路內社塔" } },
      { id: "ske_a_mid_out", x: 1380, y: 1110, lane: 1, maxHp: 2100, range: 350, atk: 122, cd: 1.24, name: { en: "Mid Lotus Gate", zh: "中路蓮華門" } },
      { id: "ske_a_top", x: 1320, y: 505, lane: 0, maxHp: 2100, range: 350, atk: 120, cd: 1.25, name: { en: "Top Sakura Watch", zh: "上路櫻庭塔" } },
      { id: "ske_a_bot", x: 1320, y: 1810, lane: 2, maxHp: 2100, range: 350, atk: 120, cd: 1.25, name: { en: "Bot Koi Watch", zh: "下路錦鯉塔" } }
    ],
    ENEMY_TOWERS: [
      { id: "ske_e_mid_v", x: 2460, y: 1110, lane: 1, maxHp: 2350, range: 360, atk: 132, cd: 1.18, name: { en: "Void Mid Vanguard", zh: "虛空中路前鋒塔" } },
      { id: "ske_e_mid_in", x: 2915, y: 800, lane: 0, requires: "ske_e_top", maxHp: 2650, range: 365, atk: 140, cd: 1.15, name: { en: "Void Top Inner", zh: "虛空上路內塔" } },
      { id: "ske_e_top", x: 2500, y: 505, lane: 0, maxHp: 2300, range: 360, atk: 128, cd: 1.20, name: { en: "Void Top Spire", zh: "虛空上路尖塔" } },
      { id: "ske_e_bot", x: 2500, y: 1810, lane: 2, maxHp: 2300, range: 360, atk: 128, cd: 1.20, name: { en: "Void Bot Spire", zh: "虛空下路尖塔" } },
      { id: "ske_e_cit", x: 2915, y: 1480, lane: 2, requires: "ske_e_bot", maxHp: 2650, range: 365, atk: 140, cd: 1.15, name: { en: "Void Bot Inner", zh: "虛空下路內塔" } }
    ],
    BUSHES: [
      { x: 1670, y: 705, r: 74 },
      { x: 1355, y: 1280, r: 74 },
      { x: 2350, y: 700, r: 76 },
      { x: 2235, y: 1525, r: 76 }
    ],
    NEUTRAL_CAMPS: [
      { id: "ske_crab_n", row: 0, x: 1555, y: 765, maxHp: 580, atk: 20, spd: 84, shards: 60, xp: 70, buff: "speed", dropCol: 0, name: { en: "Sakura Dew Crab", zh: "櫻露水晶蟹" } },
      { id: "ske_deer_s", row: 2, x: 1210, y: 1545, maxHp: 720, atk: 24, spd: 98, shards: 70, xp: 85, buff: "mana", dropCol: 2, name: { en: "Lotus Spirit Deer", zh: "蓮華靈鹿" } },
      { id: "ske_golem_nw", row: 1, x: 1270, y: 745, maxHp: 900, atk: 30, spd: 66, shards: 75, xp: 95, buff: "vitality", dropCol: 1, name: { en: "Shrine Moss Golem", zh: "古社青苔巨像" } },
      { id: "ske_beetle_sw", row: 3, x: 1540, y: 1495, maxHp: 800, atk: 20, spd: 106, shards: 115, xp: 120, buff: "jackpot", dropCol: 0, name: { en: "Lantern Chest Beetle", zh: "燈籠秘寶甲蟲" } },
      { id: "ske_golem_e", row: 1, x: 2585, y: 760, maxHp: 980, atk: 34, spd: 70, shards: 85, xp: 105, buff: "vitality", dropCol: 1, name: { en: "Void Shrine Golem", zh: "虛空古社巨像" } },
      { id: "ske_crab_e", row: 0, x: 2620, y: 1525, maxHp: 680, atk: 24, spd: 90, shards: 70, xp: 80, buff: "speed", dropCol: 0, name: { en: "Twilight Koi Crab", zh: "暮色錦鯉蟹" } }
    ],
    SECRET_SHRINES: [
      { id: "ske_chest_w", row: 0, x: 640, y: 1790, maxHp: 600, shards: 120, xp: 125, reward: "power", name: { en: "Sakura Courtyard Chest", zh: "櫻庭金蓮寶箱" } },
      { id: "ske_altar_n", row: 1, x: 2065, y: 220, maxHp: 960, shards: 150, xp: 175, reward: "crown", name: { en: "North Koi Canal Altar", zh: "北錦鯉渠秘壇" } },
      { id: "ske_vault_s", row: 2, x: 1920, y: 2040, maxHp: 1020, shards: 170, xp: 195, reward: "vault", name: { en: "South Lotus Basin Vault", zh: "南蓮池黑曜秘庫" } },
      { id: "ske_chest_e", row: 0, x: 3150, y: 385, maxHp: 960, shards: 185, xp: 210, reward: "power", name: { en: "Void Citadel Relic Cache", zh: "虛空聖殿秘寶匣" } }
    ]
  }
};

export const WORLD = {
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
};

export const MATCH_MODES = [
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
];

export const DIFFICULTIES = [
  { id: "gentle", multHp: 0.88, multAtk: 0.85, cdMult: 1.22, xpMult: 0.9, label: { en: "Gentle AI", zh: "溫和 AI" } },
  { id: "balanced", multHp: 1.05, multAtk: 1.05, cdMult: 0.98, xpMult: 1.0, label: { en: "Balanced AI", zh: "平衡 AI" } },
  { id: "master", multHp: 1.32, multAtk: 1.28, cdMult: 0.78, xpMult: 1.18, label: { en: "Master AI", zh: "大師 AI" } }
];
