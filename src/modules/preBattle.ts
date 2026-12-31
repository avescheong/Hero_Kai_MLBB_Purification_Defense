/**
 * 10-Second Pre-Battle Countdown Controller (v8.41.0)
 * Holds all heroes, companions, rivals, and minion waves at base during the
 * opening 10-second preparation phase while allowing the player to browse and
 * shop inside the Botanical Atelier.
 */

export const PRE_BATTLE_DURATION = 10;

export interface PreBattleTickResult {
  active: boolean;
  secondsLeft: number;
  ratio: number;
  tickedSecond: boolean;
  justFinished: boolean;
}

export function isPreBattleActive(state: { preBattleTimer?: number } | null | undefined): boolean {
  return Boolean(state && typeof state.preBattleTimer === "number" && Number.isFinite(state.preBattleTimer) && state.preBattleTimer > 0);
}

export function canUnitMoveOrAct(state: { preBattleTimer?: number } | null | undefined): boolean {
  return !isPreBattleActive(state);
}

export function getPreBattleSecondsLeft(state: { preBattleTimer?: number } | null | undefined): number {
  if (!isPreBattleActive(state)) return 0;
  return Math.max(0, Math.ceil(state!.preBattleTimer!));
}

export function tickPreBattleCountdown(
  state: { preBattleTimer?: number } | null | undefined,
  dt: number
): PreBattleTickResult {
  if (!state || typeof state.preBattleTimer !== "number" || !Number.isFinite(state.preBattleTimer) || state.preBattleTimer <= 0) {
    return { active: false, secondsLeft: 0, ratio: 0, tickedSecond: false, justFinished: false };
  }
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const prev = state.preBattleTimer;
  const prevSec = Math.ceil(prev);
  const next = Math.max(0, prev - safeDt);
  state.preBattleTimer = next;
  const nextSec = Math.ceil(next);
  const active = next > 0;
  return {
    active,
    secondsLeft: active ? nextSec : 0,
    ratio: active ? Math.max(0, Math.min(1, next / PRE_BATTLE_DURATION)) : 0,
    tickedSecond: active && nextSec !== prevSec,
    justFinished: prev > 0 && next <= 0,
  };
}

export const HERO_RECOMMENDED_OPENER_RELIC: Record<string, string> = {
  kai: "lotus_dew",
  sage: "lotus_dew",
  ironwood: "sunlit_cloak",
  sunpetal: "bamboo_staff",
  bug_king: "bamboo_staff",
  frost_king: "lotus_dew",
  clockwork_king: "sunlit_cloak",
  solar_king: "bamboo_staff",
  phantom_king: "bamboo_staff",
  venom_king: "lotus_dew",
  storm_king: "bamboo_staff",
};

export function getRecommendedOpenerRelicId(heroKey?: string | null): string {
  const key = typeof heroKey === "string" ? heroKey.trim().toLowerCase() : "";
  return HERO_RECOMMENDED_OPENER_RELIC[key] || "lotus_dew";
}

export function shouldShowRecommendedOpener(
  state: { preBattleTimer?: number; heroKey?: string; kai?: { heroKey?: string; [k: string]: unknown } } | null | undefined,
  relicId: string,
  owned: boolean
): boolean {
  if (owned || !isPreBattleActive(state)) return false;
  const heroKey = state?.kai?.heroKey ?? state?.heroKey;
  return relicId === getRecommendedOpenerRelicId(heroKey);
}
