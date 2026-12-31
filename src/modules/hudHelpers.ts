export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function iconBgPos(col: number, row: number): string {
  return `${(col / 3) * 100}% ${(row / 3) * 100}%`;
}

export function isForcedLandscapeMode(orientationMode: string): boolean {
  return orientationMode === "landscape" && window.innerHeight > window.innerWidth;
}

export function clientToLocalCoords(
  el: HTMLElement,
  clientX: number,
  clientY: number,
  forcedLandscape: boolean
): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  if (forcedLandscape) {
    return {
      x: clientY - rect.top,
      y: rect.right - clientX,
    };
  }
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  };
}

export function getDialogEl(id: string): HTMLDialogElement | null {
  return document.getElementById(id) as HTMLDialogElement | null;
}

export function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}


export interface HeroSkillMeta {
  tag: string;
  name: string;
  desc: string;
}

export function getHeroSkillLabels(
  heroKey: string | undefined,
  lang: string
): Record<"attack" | "s1" | "s2" | "ult", HeroSkillMeta> {
  const key = heroKey === "sage_lin" ? "sage" : (heroKey || "kai");
  const zh = lang === "zh";
  if (key === "sage") {
    return {
      attack: {
        tag: zh ? "水蓮" : "Bolt",
        name: zh ? "水蓮靈彈（三段水泡）" : "Water-Lotus Bolt (3-Hit Bubble)",
        desc: zh ? "遠程水蓮彈幕，第三段於前方凝聚巨型水泡引爆減速敵人。" : "Ranged water-lotus bolts; 3rd hit forms and pops a giant cel-shaded bubble ahead.",
      },
      s1: {
        tag: zh ? "潮汐" : "Tide",
        name: zh ? "蓮華靈潮" : "Lotus Tidal Wave",
        desc: zh ? "釋放穿透水蓮波，標記並減速路徑上的敵方首領。" : "Launches a piercing water-lotus wave that slows and marks enemies.",
      },
      s2: {
        tag: zh ? "護佑" : "Aegis",
        name: zh ? "翠竹花盾" : "Bamboo Blossom Aegis",
        desc: zh ? "治療並淨化自身與附近友軍，賦予護盾並減速周圍敵人。" : "Heals, shields, and cleanses self and nearby allies while slowing nearby foes.",
      },
      ult: {
        tag: zh ? "大淨域" : "Sanctum",
        name: zh ? "菩提淨域" : "Grand Bodhi Sanctuary",
        desc: zh ? "躍空降下聖蓮淨域，大幅治療淨化全隊並衝擊敵陣。" : "Leaps skyward to summon a healing sanctuary that cleanses allies and blasts foes.",
      },
    };
  }
  if (key === "ironwood") {
    return {
      attack: {
        tag: zh ? "重擊" : "Smash",
        name: zh ? "磐石盾斬（三段震裂）" : "Bastion Shield-Cleave (3-Hit Slam)",
        desc: zh ? "重盾橫掃、360°旋風，第三段躍起砸出前方岩柱裂地。" : "Heavy shield cleave, 360° cyclone, and a leaping tectonic monolith slam on Hit 3.",
      },
      s1: {
        tag: zh ? "震波" : "Quake",
        name: zh ? "竹壘衝擊波" : "Bamboo Fortress Wave",
        desc: zh ? "揮出寬幅玄武震波，重創並減速前方敵陣。" : "Unleashes a wide seismic crescent shockwave that damages and slows foes.",
      },
      s2: {
        tag: zh ? "鐵壁" : "Bulwark",
        name: zh ? "古木壁壘" : "Living Bark Bulwark",
        desc: zh ? "展開重盾並分攤護盾給友軍，衝鋒震暈周圍敵人。" : "Raises a heavy bastion shield shared with allies and charges into a stun-slam.",
      },
      ult: {
        tag: zh ? "神木" : "Bastion",
        name: zh ? "古樹聖壘" : "Ancient World-Tree Bastion",
        desc: zh ? "高空躍擊落下金甲結界，群體眩暈敵軍並大幅強化團隊護盾。" : "Leaps high and slams down a golden fortress dome, stunning foes and shielding allies.",
      },
    };
  }
  if (key === "sunpetal") {
    return {
      attack: {
        tag: zh ? "光箭" : "Arrow",
        name: zh ? "晨星光箭（三段紅雷）" : "Dawnstar Sun-Arrow (3-Hit Rain)",
        desc: zh ? "高速太陽箭矢，第三段召喚前方緋紅箭雨與赤雷貫穿。" : "Rapid solar arrows; 3rd hit calls crimson arrow rain and red thunder ahead.",
      },
      s1: {
        tag: zh ? "齊射" : "Volley",
        name: zh ? "烈陽扇射" : "Solar Fan Volley",
        desc: zh ? "射出扇形穿透太陽箭，點燃並重創直線敵群。" : "Fires a piercing fan of solar arrows that ignite enemies in a wide cone.",
      },
      s2: {
        tag: zh ? "躍退" : "Vault",
        name: zh ? "曦光後躍" : "Sunbeam Backflip",
        desc: zh ? "敏捷後空翻脫離威脅，獲得疾風加速並回射晨星反擊箭。" : "Backflips away from danger, gaining haste while firing a parting Dawnstar arrow.",
      },
      ult: {
        tag: zh ? "箭雨" : "Rain",
        name: zh ? "晨星箭雨" : "Dawnstar Arrow Rain",
        desc: zh ? "躍空翻轉引爆天降日輪箭雨，對前方區域造成爆發傷害。" : "Vaults skyward to unleash a devastating celestial solar arrow rain ahead.",
      },
    };
  }
  if (key === "bug_king") {
    return {
      attack: {
        tag: zh ? "六爪" : "Claw",
        name: zh ? "裂隙六爪三連擊" : "Rift Claw 3-Hit Combo",
        desc: zh ? "六肢近戰橫掃並於第三擊施加劇毒與破甲。" : "Wide 6-limb melee cleave; Hit 3 applies Venom Poison & Armor Shred.",
      },
      s1: {
        tag: zh ? "新星" : "Nova",
        name: zh ? "虛空新星" : "Void Nova",
        desc: zh ? "發射三連裂隙虛空彈並於命中爆發劇毒。" : "Fires 3-spread Void Bolts that detonate with Venom Poison.",
      },
      s2: {
        tag: zh ? "突襲" : "Rift",
        name: zh ? "裂隙突襲" : "Rift Dash",
        desc: zh ? "虛空閃步衝刺並獲得護盾，落點釋放毒牙衝擊波。" : "Phase-dash forward with Void Carapace shield & toxic arrival burst.",
      },
      ult: {
        tag: zh ? "深淵" : "Abyss",
        name: zh ? "深淵墜擊" : "Abyssal Dive",
        desc: zh ? "躍空重墜引爆深淵災厄領域，持續造成劇毒與破甲。" : "High-arc Void slam unleashing Abyssal Cataclysm & toxic rift pulses.",
      },
    };
  }
  if (key === "frost_king") {
    return {
      attack: {
        tag: zh ? "冰刃" : "Frost",
        name: zh ? "極冰螳刃三連斬" : "Glacial Scythe 3-Hit",
        desc: zh ? "寒冰鐮刃連擊，第三擊附帶減速與冰晶破甲。" : "Chilling mantis scythe strikes; Hit 3 inflicts heavy Frost Slow.",
      },
      s1: {
        tag: zh ? "冰錐" : "Shard",
        name: zh ? "極冰三連錐" : "Cryo Shard Fan",
        desc: zh ? "扇形齊射三枚冰晶長矛，穿透中線並凍結敵速。" : "Fires a 3-shard glacial lance spread that slows and pierces.",
      },
      s2: {
        tag: zh ? "寒步" : "Glide",
        name: zh ? "冰鏡滑步" : "Glacial Phase Glide",
        desc: zh ? "霜霧衝刺並獲得冰甲護盾，落點引爆寒霜衝擊波。" : "Frost-mist dash with cryo shield & chilling arrival nova.",
      },
      ult: {
        tag: zh ? "冰碎" : "Shatter",
        name: zh ? "冰晶碎裂斬" : "Cryo-Crystal Shatter",
        desc: zh ? "展開極冰鏡界領域，持續震盪並凍結周圍敵軍。" : "Unleashes the Glacial Mirror domain, shattering and slowing foes.",
      },
    };
  }
  if (key === "clockwork_king") {
    return {
      attack: {
        tag: zh ? "重齒" : "Gear",
        name: zh ? "青銅重錘三連擊" : "Brass Piston 3-Hit",
        desc: zh ? "沉重發條橫掃，第三擊震碎敵甲並減緩移動。" : "Heavy brass-armored strikes; Hit 3 crushes armor and slows.",
      },
      s1: {
        tag: zh ? "齒輪" : "Cog",
        name: zh ? "發條鋸齒齊射" : "Chrono-Cog Volley",
        desc: zh ? "發射三枚高速旋轉青銅齒輪，中軸貫穿敵陣。" : "Launches 3 spinning brass cogs with a piercing center gear.",
      },
      s2: {
        tag: zh ? "蒸汽" : "Steam",
        name: zh ? "蒸汽裝甲衝鋒" : "Steam-Plate Charge",
        desc: zh ? "高壓推進衝鋒並張開厚重青銅護盾，落點震盪敵人。" : "Pressurized dash with heavy brass barrier & shockwave slam.",
      },
      ult: {
        tag: zh ? "時鐘" : "Chrono",
        name: zh ? "黃銅時鐘齊射" : "Chrono-Barrage Volley",
        desc: zh ? "開啟蒸汽齒輪領域，強化重盾並持續轟擊周圍敵人。" : "Deploys the Steampunk Realm array, pulsing heavy brass blasts.",
      },
    };
  }
  if (key === "solar_king") {
    return {
      attack: {
        tag: zh ? "熾角" : "Ember",
        name: zh ? "熾日獨角連斬" : "Solar Horn 3-Hit",
        desc: zh ? "烈焰獨角劈砍，第三擊引爆灼燒火花。" : "Blazing beetle horn cleaves; Hit 3 ignites foes with Ember Burn.",
      },
      s1: {
        tag: zh ? "日珥" : "Flare",
        name: zh ? "熾陽三連焰彈" : "Solar Flare Spread",
        desc: zh ? "射出三道灼熱日珥火球，引燃路徑敵軍。" : "Fires 3 incandescent solar bolts that scorch and burn enemies.",
      },
      s2: {
        tag: zh ? "焰衝" : "Blaze",
        name: zh ? "火山日蝕突進" : "Eclipse Ember Surge",
        desc: zh ? "烈焰衝刺並覆蓋赤陽護盾，落點引爆火環。" : "Fiery dash with solar carapace & blazing arrival ring.",
      },
      ult: {
        tag: zh ? "日爆" : "Nova",
        name: zh ? "熾焰日珥爆" : "Solar Flare Nova",
        desc: zh ? "召喚赤焰日蝕領域，持續灼燒並轟擊大範圍敵陣。" : "Triggers a Volcanic Eclipse nova, searing all nearby enemies.",
      },
    };
  }
  if (key === "phantom_king") {
    return {
      attack: {
        tag: zh ? "幻爪" : "Blink",
        name: zh ? "紫晶幻影三連刺" : "Amethyst Phantom 3-Hit",
        desc: zh ? "疾速幻影爪擊，第三擊附加紫晶劇毒。" : "Swift phantom-cloak slashes; Hit 3 inflicts Amethyst Poison.",
      },
      s1: {
        tag: zh ? "影刃" : "Hex",
        name: zh ? "紫晶幻影三飛刃" : "Phantom Rift Blades",
        desc: zh ? "擲出三道高速紫晶影刃，穿透敵陣並施加劇毒。" : "Hurls 3 high-velocity amethyst rift blades with toxic hex.",
      },
      s2: {
        tag: zh ? "瞬影" : "Phase",
        name: zh ? "虛界幻影閃步" : "Amethyst Phase Blink",
        desc: zh ? "極速幻影閃移並獲得暗影護盾，落點綻放裂隙衝擊。" : "High-speed phase blink with shadow barrier & rift detonation.",
      },
      ult: {
        tag: zh ? "幻星" : "Mire",
        name: zh ? "紫晶幻境新星" : "Amethyst Mire Nova",
        desc: zh ? "張開紫晶虛界領域，持續侵蝕並重創周圍敵人。" : "Unleashes the Amethyst Rift domain, pulsing phantom shockwaves.",
      },
    };
  }
  if (key === "venom_king") {
    return {
      attack: {
        tag: zh ? "毒顎" : "Sting",
        name: zh ? "毒荊鍬顎三連咬" : "Venomthorn 3-Hit",
        desc: zh ? "毒藤大顎劈咬，第三擊疊加深度劇毒。" : "Thorned stag pincer strikes; Hit 3 injects potent Venom DoT.",
      },
      s1: {
        tag: zh ? "毒孢" : "Spore",
        name: zh ? "毒荊三連孢彈" : "Blightspore Volley",
        desc: zh ? "噴射三枚腐蝕毒孢彈，命中後持續造成劇毒傷害。" : "Launches 3 corrosive spore bolts that inflict lingering Poison.",
      },
      s2: {
        tag: zh ? "藤躍" : "Lunge",
        name: zh ? "毒藤突刺" : "Blighted Canopy Lunge",
        desc: zh ? "毒霧突進並張開荊棘護盾，落點爆散腐蝕毒環。" : "Toxic dash with thorn carapace & corrosive arrival burst.",
      },
      ult: {
        tag: zh ? "毒暴" : "Blight",
        name: zh ? "毒荊孢子風暴" : "Blightspore Maelstrom",
        desc: zh ? "喚起毒藤秘界領域，持續釋放劇毒孢子風暴。" : "Summons the Blighted Canopy maelstrom, saturating foes in venom.",
      },
    };
  }
  if (key === "storm_king") {
    return {
      attack: {
        tag: zh ? "雷擊" : "Volt",
        name: zh ? "雷翼電弧三連斬" : "Tempest Arc 3-Hit",
        desc: zh ? "超高速雷翼斬擊，第三擊觸發電弧麻痺減速。" : "High-speed thunderwing strikes; Hit 3 shocks and slows foes.",
      },
      s1: {
        tag: zh ? "雷箭" : "Bolt",
        name: zh ? "天雷三連電矢" : "Skybolt Triple Arc",
        desc: zh ? "疾射三道連鎖雷電矢，高速穿透並電擊敵陣。" : "Fires 3 blazing lightning bolts that pierce and shock targets.",
      },
      s2: {
        tag: zh ? "雷閃" : "Surge",
        name: zh ? "雷雲疾閃" : "Tempest Volt Dash",
        desc: zh ? "化作雷光閃衝並覆蓋電場護盾，落點引爆落雷。" : "Lightning-fast surge with static shield & thunderclap landing.",
      },
      ult: {
        tag: zh ? "天雷" : "Storm",
        name: zh ? "雷翼天雷裁決" : "Tempest Volt Judgement",
        desc: zh ? "降下雷雲天城領域，持續劈落金色天雷轟擊敵軍。" : "Calls down Skybolt Citadel judgement, pulsing golden thunder.",
      },
    };
  }
  return {
    attack: {
      tag: zh ? "普攻" : "Hit",
      name: zh ? "聖蓮連擊（三段天雷）" : "Sacred Staff Combo (3-Hit Thunder)",
      desc: zh ? "外斬火弧、360°翻身旋擊，第三段引動前方天雷爆裂。" : "Outward fire slash, 360° airborne paper-turn, and Grand Thunder slam ahead.",
    },
    s1: {
      tag: zh ? "靈波" : "Wave",
      name: zh ? "聖蓮靈波" : "Lotus Ripple",
      desc: zh ? "發射穿透蓮華靈波，附加蓮印並減速敵人。" : "Fires a piercing sacred wave that applies Lotus Mark and slows foes.",
    },
    s2: {
      tag: zh ? "突進" : "Dash",
      name: zh ? "花瓣疾行" : "Petal Dash",
      desc: zh ? "高速突進斬擊並開啟瞬反格擋，落點綻放花環。" : "High-speed dash with a parry window and blooming petal impact.",
    },
    ult: {
      tag: zh ? "絕招" : "Ult",
      name: zh ? "聖域綻放" : "Sanctuary Bloom",
      desc: zh ? "凌空降下黃金聖蓮結界，大範圍淨化並重創首領。" : "Sky-drops a golden sanctuary mandala dealing massive area purification damage.",
    },
  };
}
