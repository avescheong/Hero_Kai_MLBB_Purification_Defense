/* ============================================================================
 * src/modules/combatPrimitives.ts — Pure Combat & Zero-Allocation Helpers (v8.59.0)
 * Shared hot-loop math, alive checks, shield damage absorption, capped array push,
 * and pooled array reset utilities used across combat, wave, and render modules.
 * ============================================================================ */

export interface AliveLike {
  hp?: number;
  respawnTimer?: number;
}

export interface ShieldedUnitLike {
  hp: number;
  maxHp?: number;
  shield?: number;
}

export interface ShieldedDamageResult {
  absorbed: number;
  hpLoss: number;
  remainingHp: number;
}

/** Squared Euclidean distance (avoids sqrt in hot-loop radius checks). */
export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** True when (ax, ay) is within `range` pixels of (bx, by). */
export function withinRange(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  range: number,
): boolean {
  if (!Number.isFinite(range) || range < 0) return false;
  return distSq(ax, ay, bx, by) <= range * range;
}

/** True when a unit exists, has positive HP, and is not awaiting respawn. */
export function isUnitAlive(unit: AliveLike | null | undefined): boolean {
  if (!unit) return false;
  return (unit.hp ?? 0) > 0 && (unit.respawnTimer ?? 0) <= 0;
}

/** Clamps HP cleanly into [0, maxHp]. */
export function clampHp(hp: number, maxHp: number): number {
  const cap = Math.max(0, Number.isFinite(maxHp) ? maxHp : 0);
  if (!Number.isFinite(hp) || hp <= 0) return 0;
  return hp > cap ? cap : hp;
}

/**
 * Applies `rawDamage` against `unit.shield` first, then `unit.hp`.
 * Mutates `unit.shield` and `unit.hp` in place and returns the breakdown.
 */
export function applyShieldedDamage(
  unit: ShieldedUnitLike,
  rawDamage: number,
): ShieldedDamageResult {
  const safeHp = Number.isFinite(unit.hp) ? Math.max(0, unit.hp) : 0;
  if (!Number.isFinite(unit.hp)) unit.hp = safeHp;
  const dmg = Math.max(0, Number.isFinite(rawDamage) ? rawDamage : 0);
  if (dmg <= 0) {
    return { absorbed: 0, hpLoss: 0, remainingHp: unit.hp };
  }
  const rawShield = unit.shield ?? 0;
  const currentShield = Number.isFinite(rawShield) ? Math.max(0, rawShield) : 0;
  if (unit.shield !== undefined && !Number.isFinite(unit.shield)) unit.shield = 0;
  const absorbed = Math.min(currentShield, dmg);
  if (absorbed > 0) {
    unit.shield = currentShield - absorbed;
  }
  const hpLoss = dmg - absorbed;
  if (hpLoss > 0) {
    unit.hp = Math.max(0, safeHp - hpLoss);
  }
  return { absorbed, hpLoss, remainingHp: unit.hp };
}

/**
 * Pushes `item` into `arr` only if `arr.length < maxLen`.
 * Prevents unbounded projectile/particle/VFX growth in intense teamfights.
 */
export function pushCapped<T>(arr: T[], item: T, maxLen: number): boolean {
  if (arr.length >= maxLen) return false;
  arr.push(item);
  return true;
}

/** Resets a pooled array in place without allocating a new backing buffer. */
export function clearPooledArray<T>(arr: T[]): void {
  arr.length = 0;
}
