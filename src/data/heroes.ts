/** Unified Playable Heroes, Companion Archetypes, Parallel Bug Kings & Duo Combos (v8.58.0) */

export const PLAYABLE_HEROES = [
  {
    key: "kai",
    faction: "hero",
    imgKey: "kai",
    portraitKey: "portraitKai",
    color: "#34d399",
    name: { en: "Hero Kai", zh: "小凱英雄" },
    role: { en: "Lotus Striker", zh: "蓮華戰士" },
    tag: { en: "Balanced", zh: "均衡全能" },
    hp: 1240, mp: 260, atk: 54, speed: 214, atkRange: 105, mpRegen: 8.0
  },
  {
    key: "sage",
    faction: "hero",
    imgKey: "lotusSage",
    portraitKey: "portraitSage",
    color: "#2dd4bf",
    name: { en: "Sage Lin", zh: "蓮竹行者·林" },
    role: { en: "Mystic Healer", zh: "蓮露療癒" },
    tag: { en: "+MP & Heal", zh: "魔力回春" },
    hp: 1180, mp: 320, atk: 50, speed: 216, atkRange: 155, mpRegen: 10.2
  },
  {
    key: "ironwood",
    faction: "hero",
    imgKey: "ironwoodTank",
    portraitKey: "portraitIronwood",
    color: "#f59e0b",
    name: { en: "Ironwood", zh: "鐵木先鋒" },
    role: { en: "Bastion Tank", zh: "蒼竹巨盾" },
    tag: { en: "+25% HP", zh: "高防護盾" },
    hp: 1560, mp: 240, atk: 49, speed: 204, atkRange: 100, mpRegen: 7.5
  },
  {
    key: "sunpetal",
    faction: "hero",
    imgKey: "sunpetalArcher",
    portraitKey: "portraitSunpetal",
    color: "#fb7185",
    name: { en: "Sunpetal", zh: "日瓣射手" },
    role: { en: "Solar Archer", zh: "晨光神射" },
    tag: { en: "+Range & Spd", zh: "遠程疾風" },
    hp: 1100, mp: 270, atk: 59, speed: 228, atkRange: 185, mpRegen: 8.4
  },
  {
    key: "bug_king",
    faction: "void",
    variantKey: "void",
    imgKey: "bugKing",
    portraitKey: "portraitVoid",
    color: "#a855f7",
    name: { en: "Bug King", zh: "虛空蟲王" },
    role: { en: "Void Sovereign", zh: "六肢裂隙霸主" },
    tag: { en: "Poison & Rift", zh: "劇毒裂隙" },
    hp: 1380, mp: 290, atk: 58, speed: 212, atkRange: 122, mpRegen: 8.6
  },
  {
    key: "frost_king",
    faction: "void",
    variantKey: "frost",
    imgKey: "frostKing",
    portraitKey: "portraitFrost",
    color: "#38bdf8",
    name: { en: "Frost King", zh: "冰晶王" },
    role: { en: "Cryo Mantis", zh: "極冰螳螂" },
    tag: { en: "Chill & Freeze", zh: "冰結控場" },
    hp: 1260, mp: 310, atk: 55, speed: 218, atkRange: 150, mpRegen: 9.4
  },
  {
    key: "clockwork_king",
    faction: "void",
    variantKey: "clockwork",
    imgKey: "clockworkKing",
    portraitKey: "portraitClockwork",
    color: "#f59e0b",
    name: { en: "Brass Emperor", zh: "青銅帝" },
    role: { en: "Chrono Tank", zh: "齒輪重裝" },
    tag: { en: "Armor & Siege", zh: "鋼甲衝擊" },
    hp: 1580, mp: 260, atk: 53, speed: 202, atkRange: 118, mpRegen: 8.0
  },
  {
    key: "solar_king",
    faction: "void",
    variantKey: "solar",
    imgKey: "solarKing",
    portraitKey: "portraitSolar",
    color: "#f97316",
    name: { en: "Solar Sovereign", zh: "熾日皇" },
    role: { en: "Ember Striker", zh: "赤焰強攻" },
    tag: { en: "Burn & Burst", zh: "烈焰爆發" },
    hp: 1300, mp: 280, atk: 62, speed: 216, atkRange: 145, mpRegen: 8.6
  },
  {
    key: "phantom_king",
    faction: "void",
    variantKey: "phantom",
    imgKey: "bugKingCaped",
    portraitKey: "portraitPhantom",
    color: "#d946ef",
    name: { en: "Phantom Lord", zh: "幻影王" },
    role: { en: "Rift Assassin", zh: "紫晶刺客" },
    tag: { en: "Blink & Hex", zh: "幻影閃襲" },
    hp: 1180, mp: 300, atk: 61, speed: 228, atkRange: 155, mpRegen: 9.2
  },
  {
    key: "venom_king",
    faction: "void",
    variantKey: "venom",
    imgKey: "venomKing",
    portraitKey: "portraitVenom",
    color: "#84cc16",
    name: { en: "Venom Lord", zh: "毒荊王" },
    role: { en: "Blight Bruiser", zh: "毒藤鬥士" },
    tag: { en: "Venom DoT", zh: "劇毒腐蝕" },
    hp: 1340, mp: 295, atk: 56, speed: 215, atkRange: 138, mpRegen: 8.8
  },
  {
    key: "storm_king",
    faction: "void",
    variantKey: "storm",
    imgKey: "stormKing",
    portraitKey: "portraitStorm",
    color: "#eab308",
    name: { en: "Storm King", zh: "雷翼皇" },
    role: { en: "Tempest Flyer", zh: "雷翼突襲" },
    tag: { en: "Bolt & Haste", zh: "疾雷連鎖" },
    hp: 1240, mp: 300, atk: 60, speed: 230, atkRange: 160, mpRegen: 9.0
  }
];

export const DUO_COMBOS = {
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
  },
  bug_king: {
    key: "bug_king",
    imgKey: "portraitVoid",
    accent: "#c084fc",
    title: { en: "ABYSSAL SWARM CONVERGENCE!", zh: "深淵蟲潮合擊！" },
    sub: { en: "Void Shockwave · Venom Payload · +280 Shield", zh: "虛空衝擊波 · 劇毒侵蝕 · +280護盾" }
  },
  frost_king: {
    key: "frost_king",
    imgKey: "portraitFrost",
    accent: "#38bdf8",
    title: { en: "GLACIAL VOID SHATTER!", zh: "冰晶虛空碎裂！" },
    sub: { en: "Cryo Nova · Chill Lock · +280 Shield", zh: "冰霜新星 · 寒冰遲緩 · +280護盾" }
  },
  clockwork_king: {
    key: "clockwork_king",
    imgKey: "portraitClockwork",
    accent: "#fbbf24",
    title: { en: "CHRONO GEAR OVERLOAD!", zh: "齒輪時空超載！" },
    sub: { en: "Brass Shockwave · Rend Bleed · +280 Shield", zh: "黃銅震盪 · 撕裂流血 · +280護盾" }
  },
  solar_king: {
    key: "solar_king",
    imgKey: "portraitSolar",
    accent: "#fb923c",
    title: { en: "ECLIPSE FLARE CATACLYSM!", zh: "蝕日焚天裂變！" },
    sub: { en: "Solar Nova · Ignition Burn · +280 Shield", zh: "烈陽新星 · 灼燒爆發 · +280護盾" }
  },
  phantom_king: {
    key: "phantom_king",
    imgKey: "portraitPhantom",
    accent: "#e879f9",
    title: { en: "PHANTOM RIFT AMBUSH!", zh: "幻影裂隙突襲！" },
    sub: { en: "Amethyst Surge · Venom Strike · Haste", zh: "紫晶突襲 · 劇毒打擊 · 疾行加速" }
  },
  venom_king: {
    key: "venom_king",
    imgKey: "portraitVenom",
    accent: "#a3e635",
    title: { en: "VENOMOUS MIASMA ERUPTION!", zh: "劇毒瘴氣爆發！" },
    sub: { en: "Blight Wave · Toxic Corrosion · +280 Shield", zh: "毒荊衝擊 · 劇毒腐蝕 · +280護盾" }
  },
  storm_king: {
    key: "storm_king",
    imgKey: "portraitStorm",
    accent: "#facc15",
    title: { en: "TEMPEST LIGHTNING BARRAGE!", zh: "疾雷風暴齊射！" },
    sub: { en: "Volt Surge · Chill Lock · Haste Boost", zh: "雷翼齊射 · 電流遲緩 · 疾雷加速" }
  }
};

export const ALLY_ARCHETYPES = {
  sage: {
    key: "sage", imgKey: "lotusSage", portraitKey: "portraitSage",
    color: "#2dd4bf", ringColor: "rgba(45, 212, 191, 0.72)",
    name: { en: "Sage Lin", zh: "蓮竹行者·林" },
    role: "support", lanePref: 0, range: 265,
    hp: 1360, mp: 280, atk: 44, speed: 212,
    spawnOffX: 165, spawnOffY: 70
  },
  ironwood: {
    key: "ironwood", imgKey: "ironwoodTank", portraitKey: "portraitIronwood",
    color: "#f59e0b", ringColor: "rgba(245, 158, 11, 0.78)",
    name: { en: "Ironwood", zh: "鐵木先鋒" },
    role: "tank", lanePref: 0, range: 112,
    hp: 1780, mp: 240, atk: 40, speed: 204,
    spawnOffX: 235, spawnOffY: -78
  },
  sunpetal: {
    key: "sunpetal", imgKey: "sunpetalArcher", portraitKey: "portraitSunpetal",
    color: "#fb7185", ringColor: "rgba(251, 113, 133, 0.78)",
    name: { en: "Sunpetal", zh: "日瓣射手" },
    role: "marksman", lanePref: 1, range: 390,
    hp: 1200, mp: 260, atk: 54, speed: 226,
    spawnOffX: 155, spawnOffY: -96
  }
};

export const PARALLEL_KINGS = {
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
};

export function getHeroByKey(key: string) {
  return PLAYABLE_HEROES.find((h) => h.key === key) || PLAYABLE_HEROES[0];
}

export function getHeroFaction(key: string): "hero" | "void" {
  const h = PLAYABLE_HEROES.find((item) => item.key === key);
  return h && h.faction === "void" ? "void" : "hero";
}
