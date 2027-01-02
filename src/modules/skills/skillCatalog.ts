/**
 * Plug-and-Play Loadout Skill Catalog & Handler Registry (v8.61.0)
 * Add future S1/S2 skills by calling registerS1Skill() / registerS2Skill()
 * without modifying any central if/else dispatcher.
 */

export type S1LoadoutId = "default" | "chain_lightning" | "impale_spikes" | "shadow_zigzag";
export type S2LoadoutId = "default" | "bladestorm" | "crystal_fissure" | "tranquility_meteor";

export interface LoadoutSkillMeta {
  id: S1LoadoutId | S2LoadoutId;
  slot: "s1" | "s2";
  mpCost: number;
  cd: number;
  /** Optional 3x2 cell in SKILL_LAB_ICONS_ATLAS.webp (omit for hero default icon) */
  atlasCol?: number;
  atlasRow?: number;
  /** Optional standalone icon image URL for Skill #7+ without repacking the 3x2 atlas */
  iconUrl?: string;
  /** Optional Void-faction icon variant (e.g. Void Meteor for Tranquility/Meteor) */
  voidIconUrl?: string;
  tag: Record<string, string>;
  name: Record<string, string>;
  desc: Record<string, string>;
}

export const S1_LOADOUT_SKILLS: LoadoutSkillMeta[] = [
  {
    id: "default",
    slot: "s1",
    mpCost: 40,
    cd: 5.0,
    tag: { en: "Hero S1", zh: "原生一技" },
    name: { en: "Hero Native S1", zh: "英雄原生一技" },
    desc: { en: "Hero's default S1 (40 MP)", zh: "英雄預設一技能（40 魔力）" },
  },
  {
    id: "chain_lightning",
    slot: "s1",
    mpCost: 45,
    cd: 7.2,
    atlasCol: 0,
    atlasRow: 0,
    iconUrl: "assets/webp/SKILL_T1_Chain_Lightning.webp",
    tag: { en: "Chain", zh: "連鎖雷" },
    name: { en: "Chain Lightning", zh: "連鎖閃電" },
    desc: { en: "45 MP · 5 bounces + dense sparks (+1 in water)", zh: "45 魔力 · 5段彈跳＋細密殘餘火花（水面+1跳）" },
  },
  {
    id: "impale_spikes",
    slot: "s1",
    mpCost: 45,
    cd: 8.5,
    atlasCol: 2,
    atlasRow: 0,
    iconUrl: "assets/webp/SKILL_T1_Impale_Spikes.webp",
    tag: { en: "Impale", zh: "地刺" },
    name: { en: "Impale Spikes", zh: "熔岩地刺" },
    desc: { en: "50 MP · Obsidian spires knock-up + 1.6s Stun", zh: "50 魔力 · 黑曜地刺擊飛＋1.6秒暈眩" },
  },
  {
    id: "shadow_zigzag",
    slot: "s1",
    mpCost: 45,
    cd: 9.2,
    atlasCol: 0,
    atlasRow: 1,
    iconUrl: "assets/webp/SKILL_T1_Shadow_Zigzag.webp",
    tag: { en: "Zigzag", zh: "影閃" },
    name: { en: "Shadow Zigzag", zh: "影步連斬" },
    desc: { en: "55 MP · Untargetable 4-target spin-dash + Bleed", zh: "55 魔力 · 無敵四連瞬移旋斬＋流血" },
  },
];

export const S2_LOADOUT_SKILLS: LoadoutSkillMeta[] = [
  {
    id: "default",
    slot: "s2",
    mpCost: 50,
    cd: 6.8,
    tag: { en: "Hero S2", zh: "原生二技" },
    name: { en: "Hero Native S2", zh: "英雄原生二技" },
    desc: { en: "Hero's default S2 (50 MP)", zh: "英雄預設二技能（50 魔力）" },
  },
  {
    id: "bladestorm",
    slot: "s2",
    mpCost: 48,
    cd: 12.0,
    atlasCol: 1,
    atlasRow: 0,
    iconUrl: "assets/webp/SKILL_T2_Bladestorm.webp",
    tag: { en: "Storm", zh: "劍刃風暴" },
    name: { en: "Bladestorm", zh: "碧金劍刃風暴" },
    desc: { en: "55 MP · 3s mobile cyclone, CC-Immune + Shred", zh: "55 魔力 · 3秒移動旋風・免疫控場＋破甲" },
  },
  {
    id: "crystal_fissure",
    slot: "s2",
    mpCost: 55,
    cd: 10.0,
    atlasCol: 1,
    atlasRow: 1,
    iconUrl: "assets/webp/SKILL_T2_Crystal_Fissure.webp",
    tag: { en: "Fissure", zh: "冰裂" },
    name: { en: "Crystal Fissure", zh: "極寒冰裂" },
    desc: { en: "55 MP · Glacial wall + 2.2s Frozen ice & mist", zh: "55 魔力 · 冰晶裂壁＋2.2秒冰封與寒霧" },
  },
  {
    id: "tranquility_meteor",
    slot: "s2",
    mpCost: 50,
    cd: 11.0,
    atlasCol: 2,
    atlasRow: 1,
    iconUrl: "assets/webp/SKILL_T2_Tranquility.webp",
    voidIconUrl: "assets/webp/SKILL_T2_Void_Meteor.webp",
    tag: { en: "Lotus", zh: "聖蓮隕星" },
    name: { en: "Tranquility / Meteor", zh: "靜心蓮陣／虛空隕星" },
    desc: { en: "60 MP · Sanctuary AoE Heal+Shield / Void Meteors", zh: "60 魔力 · 聖境群補護盾／虛空隕石轟炸" },
  },
];

export function getS1LoadoutMeta(id: string | null | undefined): LoadoutSkillMeta {
  return S1_LOADOUT_SKILLS.find((s) => s.id === id) || S1_LOADOUT_SKILLS[0];
}

export function getS2LoadoutMeta(id: string | null | undefined): LoadoutSkillMeta {
  return S2_LOADOUT_SKILLS.find((s) => s.id === id) || S2_LOADOUT_SKILLS[0];
}

/**
 * Computes the overall average hero level across all active heroes in the match
 * (player hero, ally companions, and enemy bosses/heroes). Always >= 1.
 */
export function getOverallHeroLevel(S: any): number {
  if (!S) return 1;
  const levels: number[] = [];
  if (S.kai && typeof S.kai.level === "number") levels.push(Math.max(1, S.kai.level));
  if (Array.isArray(S.allyPartners)) {
    for (const ap of S.allyPartners) {
      if (ap && typeof ap.level === "number") levels.push(Math.max(1, ap.level));
    }
  }
  const enemies = Array.isArray(S.enemyHeroes) && S.enemyHeroes.length
    ? S.enemyHeroes
    : (S.rival ? [S.rival] : []);
  for (const rv of enemies) {
    if (rv && typeof rv.level === "number") levels.push(Math.max(1, rv.level));
  }
  if (!levels.length) return 1;
  const sum = levels.reduce((acc, v) => acc + v, 0);
  return sum / levels.length;
}

/**
 * Scales minion HP smoothly with overall hero level so mid- and late-game waves
 * are not wiped effortlessly by expanded skill loadouts.
 *   Lv 1  -> 1.00x
 *   Lv 5  -> 1.96x
 *   Lv 8  -> 3.10x
 *   Lv 12 -> 4.62x
 */
export function getMinionLevelHpMult(avgHeroLevel: number): number {
  const lv = Math.max(1, Number(avgHeroLevel) || 1);
  const mult = Math.min(2.8, 1 + (lv - 1) * 0.12 + Math.max(0, lv - 5) * 0.06);
  return Math.round(mult * 1000) / 1000;
}

export interface LoadoutCastDeps {
  getState: () => any;
  getWorld: () => any;
  TERRAIN: any;
  AUDIO: { sfx: (name: string) => void };
  damageTarget: (tObj: any, dmg: number, isSkill: boolean, tag?: string) => void;
  applyStatus: (unit: any, type: string, dur: number, dps?: number, fromPlayer?: boolean, stacks?: number) => void;
  cleanseStatuses: (unit: any) => void;
  getEnemyTargetsInRange: (x: number, y: number, r: number) => any[];
  addShockwave: (x: number, y: number, maxR: number, color: string) => void;
  spawnParticles: (x: number, y: number, color: string, count: number) => void;
  addPopup: (x: number, y: number, text: string, color: string) => void;
  startChoreography: (unit: any, kind: any, opts?: any) => any;
}

export function ensureLoadoutStateArrays(S: any): void {
  if (!S) return;
  if (!Array.isArray(S.dojoSpikes)) S.dojoSpikes = [];
  if (!Array.isArray(S.dojoFissures)) S.dojoFissures = [];
  if (!Array.isArray(S.dojoMeteors)) S.dojoMeteors = [];
  if (!Array.isArray(S.dojoSlashes)) S.dojoSlashes = [];
  if (!Array.isArray(S.dojoZigzagQueue)) S.dojoZigzagQueue = [];
  if (!Array.isArray(S.dojoKaiGhosts)) S.dojoKaiGhosts = [];
  if (!Array.isArray(S.dojoMistClouds)) S.dojoMistClouds = [];
  if (!Array.isArray(S.chainLightningArcs)) S.chainLightningArcs = [];
}


export interface SkillCastContext {
  S: any;
  WORLD: any;
  k: any;
  ax: number;
  ay: number;
  ang: number;
  rk: number;
  deps: LoadoutCastDeps;
}

export type SkillHandler = (ctx: SkillCastContext) => boolean;
export type SkillTickHook = (S: any, dt: number, deps: LoadoutCastDeps) => void;
export type SkillDrawHook = (
  ctx: CanvasRenderingContext2D,
  S: any,
  IMGS: Record<string, HTMLImageElement | undefined>
) => void;
export type SkillResetHook = (S: any) => void;

export interface SkillPluginSpec {
  cast: SkillHandler;
  tick?: SkillTickHook;
  draw?: SkillDrawHook;
  reset?: SkillResetHook;
}

export const S1_SKILL_REGISTRY: Record<string, SkillHandler> = {};
export const S2_SKILL_REGISTRY: Record<string, SkillHandler> = {};
export const SKILL_PLUGIN_HOOKS: Record<string, Omit<SkillPluginSpec, "cast">> = {};

function attachPluginHooks(id: string, handlerOrSpec: SkillHandler | SkillPluginSpec): SkillHandler {
  if (typeof handlerOrSpec === "function") return handlerOrSpec;
  const hooks: Omit<SkillPluginSpec, "cast"> = {};
  if (handlerOrSpec.tick) hooks.tick = handlerOrSpec.tick;
  if (handlerOrSpec.draw) hooks.draw = handlerOrSpec.draw;
  if (handlerOrSpec.reset) hooks.reset = handlerOrSpec.reset;
  if (hooks.tick || hooks.draw || hooks.reset) {
    SKILL_PLUGIN_HOOKS[id] = hooks;
  } else {
    delete SKILL_PLUGIN_HOOKS[id];
  }
  return handlerOrSpec.cast;
}

/**
 * Registers a plug-and-play S1 skill handler or full SkillPluginSpec (and appends metadata if new).
 */
export function registerS1Skill(
  id: string,
  handlerOrSpec: SkillHandler | SkillPluginSpec,
  meta?: LoadoutSkillMeta
): void {
  S1_SKILL_REGISTRY[id] = attachPluginHooks(id, handlerOrSpec);
  if (meta && !S1_LOADOUT_SKILLS.some((s) => s.id === meta.id)) {
    S1_LOADOUT_SKILLS.push(meta);
  }
}

/**
 * Registers a plug-and-play S2 skill handler or full SkillPluginSpec (and appends metadata if new).
 */
export function registerS2Skill(
  id: string,
  handlerOrSpec: SkillHandler | SkillPluginSpec,
  meta?: LoadoutSkillMeta
): void {
  S2_SKILL_REGISTRY[id] = attachPluginHooks(id, handlerOrSpec);
  if (meta && !S2_LOADOUT_SKILLS.some((s) => s.id === meta.id)) {
    S2_LOADOUT_SKILLS.push(meta);
  }
}

/**
 * Invokes any registered custom skill plugin reset hooks cleanly on match restart.
 */
export function resetCustomSkillPlugins(S: any): void {
  for (const id in SKILL_PLUGIN_HOOKS) {
    const hook = SKILL_PLUGIN_HOOKS[id]?.reset;
    if (hook) hook(S);
  }
}
