/**
 * v8.43.0 — HP & Anti-Snowball Rebalance Engine
 * Pure, deterministic, strictly-typed comeback & anti-snowball math shared across
 * Hero Kai, Allied Companions, and Enemy Bug Kings.
 */

export interface KillBountyInput {
  killerLevel: number;
  victimLevel: number;
  victimKillStreak: number;
  victimDeathStreak: number;
  baseShards: number;
  baseXp: number;
}

export interface KillBountyResult {
  shards: number;
  xp: number;
  shutdownBonusShards: number;
  isShutdown: boolean;
  feedMult: number;
}

export interface RespawnInput {
  deaths: number;
  victimLevel: number;
  avgOpponentLevel: number;
  role: "kai" | "partner" | "rival";
}

export interface TowerDeficitAura {
  allyDamageReduction: number;   // 0..0.14
  enemyDamageReduction: number;  // 0..0.14
  allyPassiveShardMult: number;  // 1.0..1.25
  enemyPassiveShardMult: number; // 1.0..1.25
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * Symmetric underdog XP catch-up & over-leveled snowball taper.
 * - Behind by >=1 level: +18% XP per level behind (capped at 1.75x).
 * - Ahead by >=2 levels: -12% XP per level beyond +1 (floored at 0.55x).
 */
export function computeComebackXpMult(receiverLevel: number, avgOpponentLevel: number): number {
  const rLv = Number.isFinite(receiverLevel) ? Math.max(1, receiverLevel) : 1;
  const oLv = Number.isFinite(avgOpponentLevel) ? Math.max(1, avgOpponentLevel) : 1;
  const diff = oLv - rLv;
  if (diff >= 1) {
    return Number(clamp(1 + diff * 0.18, 1.0, 1.75).toFixed(3));
  }
  const lead = rLv - oLv;
  if (lead >= 2) {
    return Number(clamp(1 - (lead - 1) * 0.12, 0.55, 1.0).toFixed(3));
  }
  return 1.0;
}

/**
 * Escalating shutdown bounty vs. anti-feed diminishing returns.
 * - Shutdown triggers when victim has killStreak >= 2 or is >= 2 levels ahead.
 * - Anti-feed reduces rewards down to 0.55x when farming a struggling hero (deathStreak >= 2 and not ahead).
 */
export function computeKillBounty(input: KillBountyInput): KillBountyResult {
  const killerLv = Math.max(1, Number.isFinite(input.killerLevel) ? input.killerLevel : 1);
  const victimLv = Math.max(1, Number.isFinite(input.victimLevel) ? input.victimLevel : 1);
  const streak = Math.max(0, Math.floor(input.victimKillStreak || 0));
  const deathStreak = Math.max(0, Math.floor(input.victimDeathStreak || 0));
  const baseShards = Math.max(0, input.baseShards || 0);
  const baseXp = Math.max(0, input.baseXp || 0);

  const levelGap = victimLv - killerLv;
  const isShutdown = streak >= 2 || levelGap >= 2;

  let shutdownBonusShards = 0;
  let xpMult = 1.0;
  let feedMult = 1.0;

  if (isShutdown) {
    const streakTier = streak >= 2 ? (streak - 1) : 0;
    const levelTier = levelGap >= 2 ? (levelGap - 1) : 0;
    shutdownBonusShards = clamp(45 + streakTier * 25 + levelTier * 20, 45, 150);
    xpMult = clamp(1.0 + 0.20 + streakTier * 0.10 + levelTier * 0.08, 1.25, 1.60);
  } else if (deathStreak >= 2 && levelGap <= 0) {
    feedMult = clamp(1.0 - (deathStreak - 1) * 0.15, 0.55, 1.0);
    xpMult = clamp(1.0 - (deathStreak - 1) * 0.12, 0.60, 1.0);
  }

  const shards = Math.round(baseShards * feedMult) + shutdownBonusShards;
  const xp = Math.round(baseXp * xpMult);
  return { shards, xp, shutdownBonusShards, isShutdown, feedMult };
}

/**
 * Capped respawn timers with underdog relief so late-game matches never stall
 * in 35s+ death timers while preserving meaningful death tempo.
 */
export function computeRespawnSeconds(input: RespawnInput): number {
  const d = Math.max(1, Math.floor(input.deaths || 1));
  const vLv = Math.max(1, Number.isFinite(input.victimLevel) ? input.victimLevel : 1);
  const oLv = Math.max(1, Number.isFinite(input.avgOpponentLevel) ? input.avgOpponentLevel : 1);
  const base = input.role === "rival" ? 10.0 : (input.role === "partner" ? 7.5 : 7.0);
  const perDeath = input.role === "rival" ? 2.4 : 2.2;
  const maxCap = input.role === "rival" ? 22.0 : 18.0;
  let sec = Math.min(maxCap, base + (d - 1) * perDeath);
  if (oLv - vLv >= 2) {
    sec = Math.max(input.role === "rival" ? 7.5 : 5.5, sec - 2.0);
  }
  return Number(sec.toFixed(1));
}

/**
 * Last-Stand Tower Deficit Aura: when a team is down >= 2 standing towers,
 * its heroes receive modest damage reduction and passive shard catch-up.
 */
export function computeTowerDeficitAura(allyTowersAlive: number, enemyTowersAlive: number): TowerDeficitAura {
  const a = Math.max(0, Math.floor(allyTowersAlive || 0));
  const e = Math.max(0, Math.floor(enemyTowersAlive || 0));
  const allyDeficit = e - a;
  const enemyDeficit = a - e;

  const calc = (deficit: number) => {
    if (deficit >= 3) return { dr: 0.14, shardMult: 1.25 };
    if (deficit === 2) return { dr: 0.08, shardMult: 1.15 };
    return { dr: 0, shardMult: 1.0 };
  };

  const ally = calc(allyDeficit);
  const enemy = calc(enemyDeficit);
  return {
    allyDamageReduction: ally.dr,
    enemyDamageReduction: enemy.dr,
    allyPassiveShardMult: ally.shardMult,
    enemyPassiveShardMult: enemy.shardMult,
  };
}

/**
 * Helper to compute average enemy hero level for comeback XP & respawn math.
 */
/**
 * v8.62.1 — Progressive Skill Unlocks, Level-Paced Attack Speed & Minion Level-Gap Threat
 */
export const SKILL_UNLOCK_LEVELS: Record<string, number> = {
  s1: 1,
  s2: 2,
  spell: 3,
  ult: 4,
};

export function getSkillUnlockLevel(slot: string): number {
  return Object.prototype.hasOwnProperty.call(SKILL_UNLOCK_LEVELS, slot) ? SKILL_UNLOCK_LEVELS[slot] : 1;
}

export function isSkillUnlocked(slot: string, heroLevel: number): boolean {
  const lv = Number.isFinite(heroLevel) ? Math.max(1, Math.floor(heroLevel)) : 1;
  return lv >= getSkillUnlockLevel(slot);
}

/**
 * Level-paced basic attack cooldown: deliberate at Lv. 1 (0.86s), snappy at Lv. 15 (0.48s).
 */
export function computeBasicAtkCd(
  heroLevel: number,
  atkCdMult = 1,
  odSpeed = 1,
  chronoAtk = 1
): number {
  const lv = clamp(Number.isFinite(heroLevel) ? heroLevel : 1, 1, 15);
  const baseCd = 0.86 - ((lv - 1) / 14) * (0.86 - 0.48);
  const mult = (Number.isFinite(atkCdMult) && atkCdMult > 0 ? atkCdMult : 1)
    * (Number.isFinite(odSpeed) && odSpeed > 0 ? odSpeed : 1)
    * (Number.isFinite(chronoAtk) && chronoAtk > 0 ? chronoAtk : 1);
  return Number(Math.max(0.24, baseCd * mult).toFixed(3));
}

/**
 * Minion level-difference damage multiplier:
 * When enemy wave level exceeds hero level, minions hit +25% harder per level ahead (capped at 2.0x)
 * so overstaying under-leveled forces Base Fountain recalls.
 */
export function computeMinionLevelDiffDamage(
  baseAtk: number,
  minionLevel: number,
  heroLevel: number
): number {
  const atk = Math.max(0, Number.isFinite(baseAtk) ? baseAtk : 0);
  const mLv = Number.isFinite(minionLevel) ? Math.max(1, Math.floor(minionLevel)) : 1;
  const hLv = Number.isFinite(heroLevel) ? Math.max(1, Math.floor(heroLevel)) : 1;
  const diff = mLv - hLv;
  if (diff <= 0) return Math.round(atk);
  const mult = 1 + Math.min(1.0, 0.25 * diff);
  return Math.round(atk * mult);
}

export function getAverageRivalLevel(state: any): number {
  if (!state) return 1;
  const list: any[] = (Array.isArray(state.enemyHeroes) && state.enemyHeroes.length)
    ? state.enemyHeroes
    : (state.rival ? [state.rival] : []);
  if (!list.length) return 1;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    const rv = list[i];
    if (rv && Number.isFinite(rv.level)) {
      sum += rv.level;
      count++;
    }
  }
  return count > 0 ? sum / count : 1;
}
