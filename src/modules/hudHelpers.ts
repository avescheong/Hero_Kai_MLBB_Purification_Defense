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
