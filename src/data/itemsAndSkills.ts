/** Mana Costs, Status Skills, Kindness Spells, Botanical Relics & Upgrades (v8.58.0) */

export interface RelicHeroStats {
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

export interface RivalRelicStats {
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

export const MANA_COST = { s1: 40, s2: 50, ult: 100 };
export const RIVAL_MANA_COST = { bolt: 12, s1: 38, s2: 42, ult: 85 };

export const RIVAL_COUNTER_RELICS = [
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
];

export const STATUS_SKILLS = [
  {
    id: "frost_slow", col: 0, row: 2, cd: 12, color: "#38bdf8",
    iconUrl: "assets/webp/SKILL_HEX_Frost_Slow.webp",
    tag: { en: "Slow", zh: "緩速" },
    name: { en: "Frost Lotus Slow", zh: "極冰蓮華緩速" },
    desc: { en: "265px frost pulse: Heavy Slow (4s) + 2× Chill & light damage (12s CD).", zh: "265px 冰蓮脈衝：強力緩速 4 秒 + 2 層寒氣與傷害（冷卻12秒）。" }
  },
  {
    id: "venom_poison", col: 1, row: 2, cd: 12, color: "#84cc16",
    iconUrl: "assets/webp/SKILL_HEX_Venom_Poison.webp",
    tag: { en: "Poison", zh: "劇毒" },
    name: { en: "Nightshade Poison", zh: "龍葵毒孢雲" },
    desc: { en: "265px spore cloud: 5s Poison DoT & -35% Enemy Heal (12s CD).", zh: "265px 毒孢雲霧：5 秒中毒持續傷害並降低敵方回復 35%（冷卻12秒）。" }
  },
  {
    id: "thorn_bleed", col: 2, row: 2, cd: 12, color: "#fb7185",
    iconUrl: "assets/webp/SKILL_HEX_Thorn_Bleed.webp",
    tag: { en: "Bleed", zh: "流血" },
    name: { en: "Thorn Petal Bleed", zh: "荊棘花瓣流血" },
    desc: { en: "265px thorn ring: 5s Deep Bleed DoT + Armor Shred (+18% dmg taken, 12s CD).", zh: "265px 荊棘花環：5 秒重度流血 + 破甲（承傷 +18%，冷卻12秒）。" }
  }
];

export const BATTLE_SPELLS = [
  {
    id: "flicker", col: 0, row: 3, cd: 5, mpCost: 45,
    iconUrl: "assets/webp/SKILL_T3_Petal_Flicker.webp",
    name: { en: "Petal Flicker", zh: "花瓣瞬移" },
    desc: { en: "45 MP · 5s CD: Instant non-damaging blink dash.", zh: "消耗45魔力・5秒冷卻：瞬間無傷害位移。" }
  },
  {
    id: "aegis", col: 1, row: 3, cd: 18, mpCost: 35,
    iconUrl: "assets/webp/SKILL_T3_Sanctuary_Aegis.webp",
    name: { en: "Sanctuary Aegis", zh: "蓮華護盾" },
    desc: { en: "35 MP · 18s CD: Golden lotus shield for Kai + nearest Tower.", zh: "消耗35魔力・18秒冷卻：為凱與最近蓮花塔施加金蓮護盾。" }
  },
  {
    id: "revitalize", col: 2, row: 3, cd: 20, mpCost: 40,
    iconUrl: "assets/webp/SKILL_T3_Dewdrop_Revitalize.webp",
    name: { en: "Dewdrop Revitalize", zh: "甘露回春" },
    desc: { en: "40 MP · 20s CD: 5s healing lotus spring (+30% HP).", zh: "消耗40魔力・20秒冷卻：召喚5秒療癒蓮泉（+30%血量）。" }
  },
  {
    id: "push", col: 3, row: 3, cd: 14, mpCost: 35,
    iconUrl: "assets/webp/SKILL_T3_Radiant_Push.webp",
    name: { en: "Radiant Push", zh: "慈光震退" },
    desc: { en: "35 MP · 14s CD: Long-range sunbeam knockback & damage.", zh: "消耗35魔力・14秒冷卻：遠距慈光束擊退並淨化敵軍。" }
  },
  {
    id: "portal_recall", col: 1, row: 1, cd: 16, mpCost: 35,
    iconUrl: "assets/webp/SKILL_T3_Portal_Recall.webp",
    name: { en: "Portal Recall", zh: "傳送回城" },
    desc: { en: "35 MP · 16s CD: 2.2s Return Portal to Base Fountain (+30% HP / +25% MP).", zh: "消耗35魔力・16秒冷卻：2.2秒傳送門回基地並回復30%血量與25%魔力。" }
  }
];

export const RELICS = [
  {
    id: "lotus_dew", cost: 220, col: 0, row: 0,
    name: { en: "Lotus Dew Vial", zh: "蓮露淨瓶" },
    stat: { en: "+18 Power, +55 Max MP, +2.5 MP/s", zh: "+18 淨化力，+55 魔力，+2.5 回魔/秒" },
    apply: (k: RelicHeroStats) => { k.atk += 18; k.maxMp += 55; k.mp = Math.min(k.maxMp, k.mp + 55); k.mpRegen += 2.5; },
    unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 18); k.maxMp = Math.max(80, k.maxMp - 55); k.mp = Math.min(k.mp, k.maxMp); k.mpRegen = Math.max(2.0, k.mpRegen - 2.5); }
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
    stat: { en: "+30 Power, +90 MP, +4 MP/s, -15% CD", zh: "+30 淨化力，+90 魔力，+4 回魔/秒，-15% 冷卻" },
    apply: (k: RelicHeroStats) => { k.atk += 30; k.cdMult *= 0.85; k.maxMp += 90; k.mp = Math.min(k.maxMp, k.mp + 90); k.mpRegen += 4; },
    unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 30); k.cdMult /= 0.85; k.maxMp = Math.max(80, k.maxMp - 90); k.mp = Math.min(k.mp, k.maxMp); k.mpRegen = Math.max(2.0, k.mpRegen - 4); }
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
];

export const MYTHIC_RELICS = [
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
    unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 32); k.maxMp = Math.max(80, k.maxMp - 90); k.mp = Math.min(k.mp, k.maxMp); k.mpRegen = Math.max(2.0, k.mpRegen - 4); k.atkCdMult /= 0.78; }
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
    unapply: (k: RelicHeroStats) => { k.atk = Math.max(20, k.atk - 85); k.maxHp = Math.max(400, k.maxHp - 380); k.hp = Math.min(k.hp, k.maxHp); k.maxMp = Math.max(80, k.maxMp - 130); k.mp = Math.min(k.mp, k.maxMp); k.mpRegen = Math.max(2.0, k.mpRegen - 6); k.cdMult /= 0.78; }
  }
];

export const CONSUMABLES = [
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
];

export const SKILL_UPGRADES = [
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
];

export const KINGDOM_BOOSTS = [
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
];
