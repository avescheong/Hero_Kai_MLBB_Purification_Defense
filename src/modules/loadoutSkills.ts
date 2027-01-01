/**
 * v8.56.0 — Selectable Skill 1 & Skill 2 Loadout Engine, Portal Recall Kindness Spell,
 * and Overall-Hero-Level Minion HP Scaling.
 *
 * Uses the painted SKILL_LAB_VFX_ATLAS.webp (1152x768, 3x2 grid, 384x384 per cell):
 *   (0,0) Bladestorm Jade-Gold Cyclone
 *   (1,0) Impale Molten Obsidian Spire
 *   (2,0) Crystal Fissure Glacial Cluster
 *   (0,1) Sacred Lotus Mandala
 *   (1,1) Blazing Void Meteor
 *   (2,1) Shadow Twin-Katana X-Slash
 */

import { computeChainLightningHops } from "./chainLightning";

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
  tag: Record<string, string>;
  name: Record<string, string>;
  desc: Record<string, string>;
}

export const S1_LOADOUT_SKILLS: LoadoutSkillMeta[] = [
  {
    id: "default",
    slot: "s1",
    mpCost: 40,
    cd: 3.6,
    tag: { en: "Hero S1", zh: "原生一技" },
    name: { en: "Hero Signature S1", zh: "英雄原生一技" },
    desc: { en: "Hero's default S1 (40 MP)", zh: "英雄預設一技能（40 魔力）" },
  },
  {
    id: "chain_lightning",
    slot: "s1",
    mpCost: 45,
    cd: 7.2,
    atlasCol: 0,
    atlasRow: 0,
    tag: { en: "Chain", zh: "連鎖雷" },
    name: { en: "Chain Lightning", zh: "連鎖閃電" },
    desc: { en: "45 MP · 5 bounces + dense sparks (+1 in water)", zh: "45 魔力 · 5段彈跳＋細密殘餘火花（水面+1跳）" },
  },
  {
    id: "impale_spikes",
    slot: "s1",
    mpCost: 50,
    cd: 8.5,
    atlasCol: 2,
    atlasRow: 0,
    tag: { en: "Impale", zh: "地刺" },
    name: { en: "Impale Spikes", zh: "熔岩地刺" },
    desc: { en: "50 MP · Obsidian spires knock-up + 1.6s Stun", zh: "50 魔力 · 黑曜地刺擊飛＋1.6秒暈眩" },
  },
  {
    id: "shadow_zigzag",
    slot: "s1",
    mpCost: 55,
    cd: 9.2,
    atlasCol: 0,
    atlasRow: 1,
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
    name: { en: "Hero Signature S2", zh: "英雄原生二技" },
    desc: { en: "Hero's default S2 (50 MP)", zh: "英雄預設二技能（50 魔力）" },
  },
  {
    id: "bladestorm",
    slot: "s2",
    mpCost: 55,
    cd: 9.5,
    atlasCol: 1,
    atlasRow: 0,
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
    tag: { en: "Fissure", zh: "冰裂" },
    name: { en: "Crystal Fissure", zh: "極寒冰裂" },
    desc: { en: "55 MP · Glacial wall + 2.2s Frozen ice & mist", zh: "55 魔力 · 冰晶裂壁＋2.2秒冰封與寒霧" },
  },
  {
    id: "tranquility_meteor",
    slot: "s2",
    mpCost: 60,
    cd: 11.0,
    atlasCol: 2,
    atlasRow: 1,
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
  const mult = 1 + (lv - 1) * 0.24 + Math.max(0, lv - 5) * 0.14;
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

/**
 * Casts one of the 3 selectable custom S1 skills (chain_lightning, impale_spikes, shadow_zigzag).
 * Caller has already verified cooldown <= 0 and spent the skill's Mana cost.
 */
export function castCustomS1Skill(
  skillId: S1LoadoutId,
  k: any,
  ax: number,
  ay: number,
  rk: number,
  odCd: number,
  deps: LoadoutCastDeps
): boolean {
  if (skillId === "default") return false;
  const S = deps.getState();
  const WORLD = deps.getWorld();
  if (!S || !k) return false;
  ensureLoadoutStateArrays(S);

  const meta = getS1LoadoutMeta(skillId);
  const ang = Math.atan2(ay, ax);
  k.cds.s1 = meta.cd * (k.cdMult || 1) * odCd;
  k.castAnimT = 0.28;

  if (skillId === "chain_lightning") {
    deps.startChoreography(k, "magic", { dur: 0.34, ang, skillSlot: "s1" });
    const allTargets = deps.getEnemyTargetsInRange(k.x, k.y, 440)
      .filter((tObj: any) => tObj && tObj.ref && (tObj.ref.hp || 0) > 0);
    const pool = allTargets.map((tObj: any, idx: number) => ({
      id: `${tObj.type}_${idx}`,
      x: tObj.ref.x,
      y: tObj.ref.y,
      hp: tObj.ref.hp,
      terrainZone: (deps.TERRAIN && typeof deps.TERRAIN.isInWater === "function" && deps.TERRAIN.isInWater(tObj.ref.x, tObj.ref.y)) ? "water" : undefined,
      _tObj: tObj,
    }));
    const casterInWater = Boolean(deps.TERRAIN && typeof deps.TERRAIN.isInWater === "function" && deps.TERRAIN.isInWater(k.x, k.y));
    const baseDmg = k.atk * (1.85 + (rk - 1) * 0.38);
    const hops = computeChainLightningHops(k.x, k.y, pool, {
      baseDamage: baseDmg,
      maxJumps: 5,
      hopRadius: 320,
    });
    if (!hops.length) {
      S.chainLightningArcs.push({
        fromX: k.x,
        fromY: k.y - 12,
        toX: Math.max(40, Math.min(WORLD.W - 40, k.x + ax * 220)),
        toY: Math.max(60, Math.min(WORLD.H - 60, k.y + ay * 220)),
        hopIndex: 0,
        createdAt: S.time,
        duration: 0.45,
        waterBoosted: casterInWater,
        damage: 0,
        seed: Math.floor(S.time * 100) + 17,
      });
    } else {
      hops.forEach((h) => {
        const tgt = h.target;
        if (tgt && tgt._tObj) {
          deps.damageTarget(tgt._tObj, h.damage, true, "s1");
          if (h.hopIndex === 0 && tgt._tObj.ref && (tgt._tObj.ref.freezeImmuneTimer || 0) <= 0) {
            tgt._tObj.ref.stunTimer = Math.max(tgt._tObj.ref.stunTimer || 0, 0.55);
          }
          deps.spawnParticles(tgt.x, tgt.y, h.waterBoosted ? "#67e8f9" : "#93c5fd", 7);
        }
        S.chainLightningArcs.push({
          fromX: h.fromX,
          fromY: h.fromY,
          toX: tgt.x,
          toY: tgt.y,
          hopIndex: h.hopIndex,
          createdAt: S.time,
          duration: 0.52,
          waterBoosted: h.waterBoosted,
          damage: h.damage,
          seed: Math.floor(S.time * 100) + h.hopIndex * 37,
        });
      });
      deps.addPopup(k.x, k.y - 50, `⚡ CHAIN ×${hops.length}`, "#7dd3fc");
    }
    deps.addShockwave(k.x, k.y, 118, "#38bdf8");
    deps.AUDIO.sfx("s1");
    return true;
  }

  if (skillId === "impale_spikes") {
    deps.startChoreography(k, "magic", { dur: 0.34, ang, skillSlot: "s1" });
    const count = 7;
    const hitSet = new Set<any>();
    const dmg = k.atk * (1.95 + (rk - 1) * 0.40);
    for (let i = 0; i < count; i++) {
      const dist = 56 + i * 44;
      const sx = Math.max(40, Math.min(WORLD.W - 40, k.x + ax * dist));
      const sy = Math.max(60, Math.min(WORLD.H - 60, k.y + ay * dist));
      S.dojoSpikes.push({
        x: sx,
        y: sy,
        delay: i * 0.045,
        age: 0,
        dur: 0.95,
        scale: 0.86 + (i / count) * 0.34,
        erupted: false,
      });
      deps.getEnemyTargetsInRange(sx, sy, 62).forEach((tObj: any) => {
        if (!tObj || !tObj.ref || hitSet.has(tObj.ref)) return;
        hitSet.add(tObj.ref);
        deps.damageTarget(tObj, dmg, true, "s1");
        if (tObj.type === "rival" || tObj.type === "enemy") {
          tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.55);
          tObj.ref._dojoKnockZ = 34;
          tObj.ref._dojoKnockT = 0.65;
          deps.applyStatus(tObj.ref, "shred", 4.0, 0, true);
        }
      });
    }
    deps.addShockwave(k.x + ax * 140, k.y + ay * 140, 145, "#fb923c");
    deps.spawnParticles(k.x + ax * 90, k.y + ay * 90, "#f97316", 16);
    deps.addPopup(k.x, k.y - 50, "🌋 IMPALE", "#fb923c");
    deps.AUDIO.sfx("s1");
    return true;
  }

  if (skillId === "shadow_zigzag") {
    const targets = deps.getEnemyTargetsInRange(k.x, k.y, 430)
      .filter((tObj: any) => tObj && tObj.ref && (tObj.ref.hp || 0) > 0)
      .sort((a: any, b: any) => Math.hypot(a.ref.x - k.x, a.ref.y - k.y) - Math.hypot(b.ref.x - k.x, b.ref.y - k.y))
      .slice(0, 4);
    const dmg = k.atk * (1.28 + (rk - 1) * 0.26);
    k.invulnTimer = Math.max(k.invulnTimer || 0, 0.72);
    deps.startChoreography(k, "teleport_arrive", { dur: 0.42, ang });
    if (!targets.length) {
      // Phantom dash forward if no enemies nearby
      S.dojoKaiGhosts.push({ x: k.x, y: k.y, life: 0.48, maxLife: 0.48, spin: 0 });
      k.x = Math.max(40, Math.min(WORLD.W - 40, k.x + ax * 210));
      k.y = Math.max(60, Math.min(WORLD.H - 60, k.y + ay * 210));
      if (deps.TERRAIN && typeof deps.TERRAIN.resolveObstacles === "function") {
        deps.TERRAIN.resolveObstacles(k, false, WORLD.W, WORLD.H);
      }
      S.dojoSlashes.push({ x: k.x, y: k.y, rot: ang, age: 0, dur: 0.42, size: 120 });
    } else {
      S.dojoZigzagQueue.push({
        targets,
        idx: 0,
        stepT: 0.01,
        dmg,
        bleedDps: k.atk * 0.34,
        returnX: k.x,
        returnY: k.y,
      });
    }
    deps.addShockwave(k.x, k.y, 105, "#c084fc");
    deps.spawnParticles(k.x, k.y, "#e879f9", 14);
    deps.addPopup(k.x, k.y - 50, "⚔ SHADOW ZIGZAG", "#e879f9");
    deps.AUDIO.sfx("s2");
    return true;
  }

  return false;
}

/**
 * Casts one of the 3 selectable custom S2 skills (bladestorm, crystal_fissure, tranquility_meteor).
 * Caller has already verified cooldown <= 0 and spent the skill's Mana cost.
 */
export function castCustomS2Skill(
  skillId: S2LoadoutId,
  k: any,
  ax: number,
  ay: number,
  rk: number,
  odCd: number,
  deps: LoadoutCastDeps
): boolean {
  if (skillId === "default") return false;
  const S = deps.getState();
  const WORLD = deps.getWorld();
  if (!S || !k) return false;
  ensureLoadoutStateArrays(S);

  const meta = getS2LoadoutMeta(skillId);
  const ang = Math.atan2(ay, ax);
  k.cds.s2 = meta.cd * (k.cdMult || 1) * odCd;
  k.castAnimT = 0.28;

  if (skillId === "bladestorm") {
    k.ccImmuneTimer = Math.max(k.ccImmuneTimer || 0, 3.0);
    k.hasteTimer = Math.max(k.hasteTimer || 0, 3.0);
    k.shield = Math.max(k.shield || 0, 120 + rk * 45);
    deps.cleanseStatuses(k);
    k.slowTimer = 0;
    S.dojoBladestorm = {
      timer: 3.0,
      maxTimer: 3.0,
      tickCd: 0.01,
      radius: 148 + (rk - 1) * 10,
      dmgPerTick: k.atk * (0.62 + (rk - 1) * 0.14),
      spin: 0,
    };
    deps.startChoreography(k, "magic", { dur: 0.40, ang, skillSlot: "s2" });
    deps.addShockwave(k.x, k.y, 152, "#34d399");
    deps.spawnParticles(k.x, k.y, "#fde047", 18);
    deps.addPopup(k.x, k.y - 54, "🌀 BLADESTORM", "#6ee7b7");
    deps.AUDIO.sfx("purify");
    return true;
  }

  if (skillId === "crystal_fissure") {
    deps.startChoreography(k, "magic", { dur: 0.34, ang, skillSlot: "s2" });
    const count = 6;
    const hitSet = new Set<any>();
    const dmg = k.atk * (1.75 + (rk - 1) * 0.36);
    for (let i = 0; i < count; i++) {
      const dist = 62 + i * 44;
      const fx = Math.max(40, Math.min(WORLD.W - 40, k.x + ax * dist));
      const fy = Math.max(60, Math.min(WORLD.H - 60, k.y + ay * dist));
      S.dojoFissures.push({
        x: fx,
        y: fy,
        delay: i * 0.035,
        age: 0,
        dur: 3.2,
        scale: 0.85 + (i % 2) * 0.18,
      });
      // Drifting cold frost mist clouds along the glacial fissure
      for (let m = 0; m < 3; m++) {
        S.dojoMistClouds.push({
          x: fx + (Math.random() - 0.5) * 46,
          y: fy + (Math.random() - 0.5) * 32,
          vx: (Math.random() - 0.5) * 20,
          vy: -10 - Math.random() * 14,
          r: 22 + Math.random() * 18,
          age: 0,
          dur: 2.2 + Math.random() * 1.1,
        });
      }
      deps.getEnemyTargetsInRange(fx, fy, 74).forEach((tObj: any) => {
        if (!tObj || !tObj.ref || hitSet.has(tObj.ref)) return;
        hitSet.add(tObj.ref);
        deps.damageTarget(tObj, dmg, true, "s2");
        if (tObj.type === "rival" || tObj.type === "enemy") {
          deps.applyStatus(tObj.ref, "freeze", 2.2, 0, true);
          deps.applyStatus(tObj.ref, "chill", 4.0, 0, true, 2);
          tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer || 0, 3.8);
          // Emit extra frost mist right around each frozen target
          for (let m = 0; m < 4; m++) {
            S.dojoMistClouds.push({
              x: tObj.ref.x + (Math.random() - 0.5) * 34,
              y: tObj.ref.y + (Math.random() - 0.5) * 26,
              vx: (Math.random() - 0.5) * 16,
              vy: -12 - Math.random() * 12,
              r: 20 + Math.random() * 14,
              age: 0,
              dur: 2.4,
            });
          }
        }
      });
    }
    deps.addShockwave(k.x + ax * 130, k.y + ay * 130, 155, "#7dd3fc");
    deps.spawnParticles(k.x + ax * 110, k.y + ay * 110, "#bae6fd", 20);
    deps.addPopup(k.x, k.y - 54, "❄️ CRYSTAL FISSURE", "#bae6fd");
    deps.AUDIO.sfx("s1");
    return true;
  }

  if (skillId === "tranquility_meteor") {
    deps.startChoreography(k, "magic", { dur: 0.38, ang, skillSlot: "s2" });
    const isVoid = S.playerFaction === "void";
    if (!isVoid) {
      // Sanctuary: Painted Sacred Lotus Mandala AoE Heal + Shield + Cleanse + Haste
      const healSelf = Math.round(k.maxHp * (0.20 + (rk - 1) * 0.04));
      const shieldAmt = 200 + rk * 65;
      k.hp = Math.min(k.maxHp, k.hp + healSelf);
      k.shield = Math.max(k.shield || 0, shieldAmt);
      k.hasteTimer = Math.max(k.hasteTimer || 0, 2.5);
      deps.cleanseStatuses(k);
      (S.allyPartners || []).forEach((ap: any) => {
        if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - k.x, ap.y - k.y) <= 320) {
          ap.hp = Math.min(ap.maxHp, ap.hp + Math.round(ap.maxHp * 0.22));
          ap.shield = Math.max(ap.shield || 0, shieldAmt);
          deps.cleanseStatuses(ap);
        }
      });
      (S.allies || []).forEach((m: any) => {
        if (m && m.hp > 0 && Math.hypot(m.x - k.x, m.y - k.y) <= 300) {
          m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.25));
        }
      });
      S.dojoMeteors.push({
        kind: "lotus",
        x: k.x,
        y: k.y,
        age: 0,
        dur: 2.8,
        impacted: true,
      });
      deps.addShockwave(k.x, k.y, 240, "#34d399");
      deps.addShockwave(k.x, k.y, 155, "#fde047");
      deps.spawnParticles(k.x, k.y, "#6ee7b7", 24);
      deps.addPopup(k.x, k.y - 54, "🪷 TRANQUILITY", "#6ee7b7");
      deps.AUDIO.sfx("purify");
    } else {
      // Void: 3 Blazing Void Meteors crashing onto aim zone / nearest enemy cluster
      const nearEnemies = deps.getEnemyTargetsInRange(k.x, k.y, 440)
        .filter((tObj: any) => tObj && tObj.ref && (tObj.ref.hp || 0) > 0);
      const centerX = nearEnemies.length ? nearEnemies[0].ref.x : Math.max(60, Math.min(WORLD.W - 60, k.x + ax * 220));
      const centerY = nearEnemies.length ? nearEnemies[0].ref.y : Math.max(80, Math.min(WORLD.H - 80, k.y + ay * 220));
      const dmg = k.atk * (1.35 + (rk - 1) * 0.30);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + 0.4;
        const dist = i === 0 ? 0 : 74;
        S.dojoMeteors.push({
          kind: "meteor",
          x: Math.max(50, Math.min(WORLD.W - 50, centerX + Math.cos(a) * dist)),
          y: Math.max(70, Math.min(WORLD.H - 70, centerY + Math.sin(a) * dist)),
          delay: i * 0.18,
          age: 0,
          dur: 1.35,
          impactAt: 0.46,
          impacted: false,
          dmg,
          burnDps: k.atk * 0.32,
        });
      }
      deps.addPopup(k.x, k.y - 54, "☄️ VOID METEORS", "#fb923c");
      deps.AUDIO.sfx("s2");
    }
    return true;
  }

  return false;
}

/**
 * Ticks all active custom S1/S2 loadout effects + Portal Recall Kindness Spell channel.
 */
export function tickLoadoutSkills(S: any, dt: number, deps: LoadoutCastDeps): void {
  if (!S || !S.kai) return;
  ensureLoadoutStateArrays(S);
  const k = S.kai;
  const WORLD = deps.getWorld();

  // Decay invuln & CC immunity timers
  if ((k.invulnTimer || 0) > 0) k.invulnTimer = Math.max(0, k.invulnTimer - dt);
  if ((k.ccImmuneTimer || 0) > 0) {
    k.ccImmuneTimer = Math.max(0, k.ccImmuneTimer - dt);
    if (k.stunTimer > 0) k.stunTimer = 0;
    if (k.statuses && (k.statuses.freeze || k.statuses.silence)) {
      delete k.statuses.freeze;
      delete k.statuses.silence;
    }
  }

  // 1. Portal Recall Kindness Spell channel
  if ((k.portalRecallTimer || 0) > 0) {
    const interrupted = (k.stunTimer || 0) > 0 || Boolean(k.statuses && k.statuses.freeze);
    if (interrupted) {
      k.portalRecallTimer = 0;
      deps.addPopup(k.x, k.y - 44, "Portal Interrupted!", "#fca5a5");
    } else {
      k.portalRecallTimer -= dt;
      if (k.portalRecallTimer <= 0) {
        k.portalRecallTimer = 0;
        const adv = WORLD.ADV_DIR ?? 1;
        const isVoid = S.playerFaction === "void";
        const destX = WORLD.SHOP_ZONE ? WORLD.SHOP_ZONE.x - 20 * adv : WORLD.HEART.x + 120 * adv;
        const destY = WORLD.SHOP_ZONE ? WORLD.SHOP_ZONE.y + 96 : WORLD.HEART.y;
        deps.addShockwave(k.x, k.y, 110, isVoid ? "#c084fc" : "#38bdf8");
        deps.spawnParticles(k.x, k.y, isVoid ? "#c084fc" : "#7dd3fc", 18);
        k.x = destX;
        k.y = destY;
        k.hp = Math.min(k.maxHp, k.hp + Math.round(k.maxHp * 0.30));
        k.mp = Math.min(k.maxMp, k.mp + Math.round(k.maxMp * 0.25));
        deps.cleanseStatuses(k);
        deps.startChoreography(k, "teleport_arrive", { dur: 0.48 });
        deps.addShockwave(k.x, k.y, 138, isVoid ? "#c084fc" : "#fde047");
        deps.addShockwave(k.x, k.y, 92, "#38bdf8");
        deps.spawnParticles(k.x, k.y, isVoid ? "#e879f9" : "#fde047", 26);
        deps.addPopup(k.x, k.y - 54, "🌀 PORTAL RECALL", "#7dd3fc");
        deps.AUDIO.sfx("purify");
      }
    }
  }

  // 2. Bladestorm mobile cyclone
  if (S.dojoBladestorm) {
    const bs = S.dojoBladestorm;
    bs.timer -= dt;
    bs.spin = (bs.spin || 0) + dt * 13.5;
    bs.tickCd -= dt;
    if (bs.tickCd <= 0) {
      bs.tickCd = 0.36;
      deps.getEnemyTargetsInRange(k.x, k.y, bs.radius).forEach((tObj: any) => {
        if (!tObj || !tObj.ref || (tObj.ref.hp || 0) <= 0) return;
        deps.damageTarget(tObj, bs.dmgPerTick, true, "s2");
        if (tObj.type === "rival" || tObj.type === "enemy") {
          deps.applyStatus(tObj.ref, "shred", 3.2, 0, true);
        }
      });
      deps.spawnParticles(k.x, k.y, "#34d399", 5);
    }
    if (bs.timer <= 0 || k.respawnTimer > 0) {
      S.dojoBladestorm = null;
    }
  }

  // 3. Shadow Zigzag multi-target choreographed dashes
  for (let i = S.dojoZigzagQueue.length - 1; i >= 0; i--) {
    const zq = S.dojoZigzagQueue[i];
    zq.stepT -= dt;
    if (zq.stepT <= 0) {
      if (zq.idx < zq.targets.length) {
        const tObj = zq.targets[zq.idx];
        zq.idx++;
        zq.stepT = 0.135;
        if (tObj && tObj.ref && (tObj.ref.hp || 0) > 0) {
          S.dojoKaiGhosts.push({ x: k.x, y: k.y, life: 0.48, maxLife: 0.48, spin: zq.idx * 1.4 });
          const side = zq.idx % 2 === 0 ? 1 : -1;
          const nx = Math.max(44, Math.min(WORLD.W - 44, tObj.ref.x + side * 42));
          const ny = Math.max(64, Math.min(WORLD.H - 64, tObj.ref.y - 10));
          const dashAng = Math.atan2(ny - k.y, nx - k.x);
          k.x = nx;
          k.y = ny;
          if (deps.TERRAIN && typeof deps.TERRAIN.resolveObstacles === "function") {
            deps.TERRAIN.resolveObstacles(k, false, WORLD.W, WORLD.H);
          }
          deps.startChoreography(k, "teleport_arrive", { dur: 0.24, ang: dashAng });
          deps.damageTarget(tObj, zq.dmg, true, "s1");
          if (tObj.type === "rival" || tObj.type === "enemy") {
            deps.applyStatus(tObj.ref, "bleed", 4.5, zq.bleedDps, true);
          }
          S.dojoSlashes.push({ x: tObj.ref.x, y: tObj.ref.y, rot: dashAng, age: 0, dur: 0.46, size: 118 });
          deps.spawnParticles(tObj.ref.x, tObj.ref.y, "#e879f9", 9);
          deps.AUDIO.sfx("s2");
        }
      } else {
        S.dojoZigzagQueue.splice(i, 1);
      }
    }
  }

  // 4. Spikes, Fissures, Meteors, Slashes, Ghosts, Mist Clouds
  for (let i = S.dojoSpikes.length - 1; i >= 0; i--) {
    const sp = S.dojoSpikes[i];
    if (sp.delay > 0) { sp.delay -= dt; continue; }
    if (!sp.erupted) {
      sp.erupted = true;
      deps.spawnParticles(sp.x, sp.y, "#fb923c", 6);
    }
    sp.age += dt;
    if (sp.age >= sp.dur) S.dojoSpikes.splice(i, 1);
  }

  for (let i = S.dojoFissures.length - 1; i >= 0; i--) {
    const f = S.dojoFissures[i];
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.age += dt;
    if (f.age >= f.dur) S.dojoFissures.splice(i, 1);
  }

  for (let i = S.dojoMeteors.length - 1; i >= 0; i--) {
    const m = S.dojoMeteors[i];
    if ((m.delay || 0) > 0) { m.delay -= dt; continue; }
    m.age += dt;
    if (m.kind === "meteor" && !m.impacted && m.age >= (m.impactAt || 0.46)) {
      m.impacted = true;
      deps.addShockwave(m.x, m.y, 138, "#f97316");
      deps.spawnParticles(m.x, m.y, "#fb923c", 18);
      deps.getEnemyTargetsInRange(m.x, m.y, 125).forEach((tObj: any) => {
        if (!tObj || !tObj.ref || (tObj.ref.hp || 0) <= 0) return;
        deps.damageTarget(tObj, m.dmg, true, "s2");
        if (tObj.type === "rival" || tObj.type === "enemy") {
          deps.applyStatus(tObj.ref, "burn", 4.5, m.burnDps, true);
          if ((tObj.ref.freezeImmuneTimer || 0) <= 0) {
            tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 0.9);
          }
        }
      });
      deps.AUDIO.sfx("s1");
    }
    if (m.age >= m.dur) S.dojoMeteors.splice(i, 1);
  }

  for (let i = S.dojoSlashes.length - 1; i >= 0; i--) {
    S.dojoSlashes[i].age += dt;
    if (S.dojoSlashes[i].age >= S.dojoSlashes[i].dur) S.dojoSlashes.splice(i, 1);
  }

  for (let i = S.dojoKaiGhosts.length - 1; i >= 0; i--) {
    S.dojoKaiGhosts[i].life -= dt;
    if (S.dojoKaiGhosts[i].life <= 0) S.dojoKaiGhosts.splice(i, 1);
  }

  for (let i = S.dojoMistClouds.length - 1; i >= 0; i--) {
    const mc = S.dojoMistClouds[i];
    mc.age += dt;
    mc.x += mc.vx * dt;
    mc.y += mc.vy * dt;
    if (mc.age >= mc.dur) S.dojoMistClouds.splice(i, 1);
  }

  // Decay Impale Z-knockup visual bounce on enemies
  const allUnits = [...(S.enemies || []), ...(S.enemyHeroes || []), S.rival].filter(Boolean);
  for (const u of allUnits) {
    if ((u._dojoKnockT || 0) > 0) {
      u._dojoKnockT = Math.max(0, u._dojoKnockT - dt);
      if (u._dojoKnockT <= 0) u._dojoKnockZ = 0;
    }
  }
}

function drawVfxAtlasCell(
  ctx: CanvasRenderingContext2D,
  atlas: HTMLImageElement | undefined,
  col: number,
  row: number,
  x: number,
  y: number,
  size: number,
  rot: number,
  alpha: number,
  additive = false
): void {
  if (!atlas || !atlas.complete || !atlas.naturalWidth) return;
  const cw = atlas.naturalWidth / 3;
  const ch = atlas.naturalHeight / 2;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  if (additive) ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(atlas, col * cw, row * ch, cw, ch, -size / 2, -size / 2, size, size);
  ctx.restore();
}

/**
 * Renders all painted SKILL_LAB_VFX_ATLAS.webp effects, Portal Recall circle,
 * and drifting frost mist clouds in world coordinates.
 */
export function drawLoadoutSkillsVfx(
  ctx: CanvasRenderingContext2D,
  S: any,
  IMGS: Record<string, HTMLImageElement | undefined>
): void {
  if (!S) return;
  const atlas = IMGS.skillLabVfxAtlas;

  // 1. Sacred Lotus Mandala / Void Meteors
  if (Array.isArray(S.dojoMeteors)) {
    for (const m of S.dojoMeteors) {
      if ((m.delay || 0) > 0) continue;
      if (m.kind === "lotus") {
        const p = m.age / m.dur;
        const alpha = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.55) / 0.45);
        drawVfxAtlasCell(ctx, atlas, 0, 1, m.x, m.y, 265 + Math.sin(m.age * 5) * 10, m.age * 0.55, alpha * 0.92, true);
      } else {
        const imp = m.impactAt || 0.46;
        if (m.age < imp) {
          const p = m.age / imp;
          // Target ground telegraph ring
          ctx.save();
          ctx.beginPath();
          ctx.arc(m.x, m.y, 82 * (0.4 + p * 0.6), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.35 + p * 0.55})`;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
          // Falling painted Void Meteor
          const dropY = m.y - (1 - p) * 260;
          const dropX = m.x + (1 - p) * 95;
          drawVfxAtlasCell(ctx, atlas, 1, 1, dropX, dropY, 128 + p * 26, -0.45, 0.96, false);
        } else {
          const p = (m.age - imp) / Math.max(0.01, m.dur - imp);
          drawVfxAtlasCell(ctx, atlas, 1, 1, m.x, m.y, 178 + p * 44, p * 0.8, (1 - p) * 0.92, true);
        }
      }
    }
  }

  // 2. Crystal Fissure Glacial Walls (2, 0)
  if (Array.isArray(S.dojoFissures)) {
    for (const f of S.dojoFissures) {
      if (f.delay > 0) continue;
      const p = f.age / f.dur;
      const pop = p < 0.08 ? p / 0.08 : 1;
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      drawVfxAtlasCell(ctx, atlas, 2, 0, f.x, f.y - 8, 92 * (f.scale || 1) * pop, 0, fade * 0.95, false);
    }
  }

  // 3. Impale Molten Obsidian Spires (1, 0)
  if (Array.isArray(S.dojoSpikes)) {
    for (const sp of S.dojoSpikes) {
      if (sp.delay > 0) continue;
      const p = sp.age / sp.dur;
      const pop = p < 0.14 ? p / 0.14 : 1;
      const fade = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
      drawVfxAtlasCell(ctx, atlas, 1, 0, sp.x, sp.y - 12 * pop, 94 * (sp.scale || 1) * pop, 0, fade * 0.95, false);
    }
  }

  // 4. Bladestorm Jade-Gold Cyclone around Kai (0, 0)
  if (S.dojoBladestorm && S.kai) {
    const bs = S.dojoBladestorm;
    const fade = Math.min(1, bs.timer / 0.35);
    drawVfxAtlasCell(ctx, atlas, 0, 0, S.kai.x, S.kai.y, bs.radius * 2.05, bs.spin, fade * 0.88, true);
    drawVfxAtlasCell(ctx, atlas, 0, 0, S.kai.x, S.kai.y, bs.radius * 1.55, -bs.spin * 1.3, fade * 0.55, true);
  }

  // 5. Shadow Zigzag Phantom Ghosts + Painted Twin-Katana X-Slashes (2, 1)
  if (Array.isArray(S.dojoKaiGhosts)) {
    for (const g of S.dojoKaiGhosts) {
      const a = Math.max(0, g.life / Math.max(0.01, g.maxLife));
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = "#c084fc";
      ctx.beginPath();
      ctx.ellipse(0, 0, 22 * (1 + (1 - a) * 0.3), 34 * (1 + (1 - a) * 0.2), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  if (Array.isArray(S.dojoSlashes)) {
    for (const sl of S.dojoSlashes) {
      const p = sl.age / sl.dur;
      drawVfxAtlasCell(ctx, atlas, 2, 1, sl.x, sl.y, (sl.size || 118) * (0.85 + p * 0.35), sl.rot || 0, (1 - p) * 0.96, true);
    }
  }

  // 6. Drifting Cold Frost Mist Clouds (Crystal Fissure & Frozen after-effect)
  if (Array.isArray(S.dojoMistClouds)) {
    for (const mc of S.dojoMistClouds) {
      const p = mc.age / mc.dur;
      const alpha = (p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8)) * 0.42;
      const rad = mc.r * (0.85 + p * 0.55);
      const grad = ctx.createRadialGradient(mc.x, mc.y, 2, mc.x, mc.y, rad);
      grad.addColorStop(0, `rgba(224, 242, 254, ${alpha})`);
      grad.addColorStop(0.55, `rgba(125, 211, 252, ${alpha * 0.55})`);
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mc.x, mc.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 7. Portal Recall Kindness Spell Ring around Hero Kai
  if (S.kai && (S.kai.portalRecallTimer || 0) > 0) {
    const k = S.kai;
    const pct = Math.max(0, Math.min(1, 1 - k.portalRecallTimer / 2.2));
    const col = S.playerFaction === "void" ? "#c084fc" : "#38bdf8";
    ctx.save();
    ctx.translate(k.x, k.y + 8);
    // Glowing outer portal ring
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.lineWidth = 4;
    ctx.stroke();
    // Progress arc
    ctx.beginPath();
    ctx.arc(0, 0, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.stroke();
    // Rotating inner rune diamond
    ctx.rotate((S.time || 0) * 3.4);
    ctx.strokeStyle = "rgba(253, 224, 71, 0.72)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.restore();
  }
}
