/**
 * Hero Kai MLBB Purification Defense — v8.48.0
 * Pure-Code 60 FPS Turn-Smoothing Engine
 *
 * Three lightweight, zero-allocation turn-smoothing primitives:
 *  1. thinEdgeTurnScaleX: non-collapsing 2.5D card-turn foreshortening with a crisp 0.07 thin edge
 *     at 90°/270° (cutting the old 0.22 seam snap by >3x while keeping sprites visible).
 *  2. computeSpinGhostPose: angular-phase lagged spin ghosts that trail the actual spin rotation
 *     instead of duplicating the hero's instantaneous width.
 *  3. stepDampedWalkTurn: framerate-independent 80ms smoothstep damped walk-turn transition for
 *     Hero Kai, Allied Companions, and all 7 Bug Kings so left/right pivots glide instead of snapping.
 */

export const TURN_EDGE_MIN = 0.07;
export const WALK_TURN_DURATION_SEC = 0.08;

export interface TurnSmoothable {
  _visualFacing?: number;
  _turnStartFacing?: number;
  _turnTarget?: number;
  _turnElapsed?: number;
}

export interface WalkTurnEval {
  /** Signed smoothed facing scalar in [-1, +1]. */
  visualFacing: number;
  /** Positive horizontal scale multiplier in [TURN_EDGE_MIN, 1.0]. */
  scaleX: number;
  /** Subtle elastic vertical stretch multiplier in [1.0, 1.05]. */
  scaleY: number;
  /** True when the smoothed sprite should render flipped left (visualFacing < 0). */
  flipX: boolean;
  /** True while actively mid-turn (0 < elapsed < duration). */
  turning: boolean;
}

export interface SpinGhostPose {
  /** Signed scaleX for this lagged ghost (sign encodes flipX, abs encodes width). */
  scaleX: number;
  /** Subtle tangential X offset along the spin arc. */
  offsetX: number;
  /** Lagged rotation tilt in radians. */
  rot: number;
  /** Base alpha multiplier for this ghost index. */
  alphaScale: number;
  /** Lagged spin angle in radians. */
  gTheta: number;
}

/**
 * Thin-edge 2.5D horizontal turn helper.
 * Maps phase angle `theta` (radians) to a signed scaleX in [-1, -0.07] U [0.07, 1]
 * so spinning sprites pinch cleanly across the 90°/270° mirror seam without vanishing.
 */
export function thinEdgeTurnScaleX(theta: number, baseDir: number): number {
  const safeTheta = Number.isFinite(theta) ? theta : 0;
  const dir = baseDir < 0 ? -1 : 1;
  const c = Math.cos(safeTheta);
  const sign = c >= 0 ? 1 : -1;
  const mag = TURN_EDGE_MIN + (1 - TURN_EDGE_MIN) * Math.pow(Math.abs(c), 0.88);
  return sign * mag * dir;
}

/**
 * Evaluates an angular-phase lagged spin ghost trailing behind `spinTheta`.
 */
export function computeSpinGhostPose(
  spinTheta: number,
  baseDir: number,
  ghostIndex: number,
  ghostSpread: number,
  baseRot: number
): SpinGhostPose {
  const gi = Math.max(1, ghostIndex);
  const spread = Number.isFinite(ghostSpread) ? ghostSpread : 0.34;
  const gTheta = spinTheta - gi * spread * 0.65;
  const widthDecay = Math.max(0.75, 1 - gi * 0.04);
  const scaleX = thinEdgeTurnScaleX(gTheta, baseDir) * widthDecay;
  const offsetX = Math.sin(gTheta) * gi * 4.5;
  const rot = (Number.isFinite(baseRot) ? baseRot : 0) * (1 - gi * 0.22) + Math.sin(gTheta) * 0.06;
  const alphaScale = 0.30 / (gi * 0.85 + 0.35);
  return { scaleX, offsetX, rot, alphaScale, gTheta };
}

/**
 * Syncs a unit's damped walk-turn state to match a choreography exit facing
 * so transitioning from a spin back into walking never snaps.
 */
export function syncWalkTurnFacing(unit: TurnSmoothable | null | undefined, signedScaleX: number): void {
  if (!unit) return;
  const dir = signedScaleX < 0 ? -1 : 1;
  unit._visualFacing = dir;
  unit._turnStartFacing = dir;
  unit._turnTarget = dir;
  unit._turnElapsed = WALK_TURN_DURATION_SEC;
}

/**
 * Advances a unit's 80ms smoothstep damped walk-turn state.
 * Framerate-independent across 30/60/120 Hz and preserves continuity on rapid zig-zag flips.
 */
export function stepDampedWalkTurn(
  unit: TurnSmoothable | null | undefined,
  targetFacing: number,
  dt: number,
  durationSec = WALK_TURN_DURATION_SEC
): WalkTurnEval {
  const target = targetFacing < 0 ? -1 : 1;
  if (!unit) {
    return { visualFacing: target, scaleX: 1, scaleY: 1, flipX: target < 0, turning: false };
  }

  const dur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : WALK_TURN_DURATION_SEC;
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.05, dt) : 0;

  // First-frame initialization: lock cleanly to initial facing with no spurious startup flip
  if (typeof unit._visualFacing !== "number" || !Number.isFinite(unit._visualFacing)) {
    unit._visualFacing = target;
    unit._turnStartFacing = target;
    unit._turnTarget = target;
    unit._turnElapsed = dur;
    return { visualFacing: target, scaleX: 1, scaleY: 1, flipX: target < 0, turning: false };
  }

  // Trigger a new smooth turn from the current visualFacing when target direction changes
  if (unit._turnTarget !== target) {
    unit._turnStartFacing = unit._visualFacing;
    unit._turnTarget = target;
    unit._turnElapsed = 0;
  }

  const elapsed = Math.min(dur, (unit._turnElapsed ?? dur) + safeDt);
  unit._turnElapsed = elapsed;

  const u = Math.max(0, Math.min(1, elapsed / dur));
  if (u >= 1) {
    unit._visualFacing = target;
    return { visualFacing: target, scaleX: 1, scaleY: 1, flipX: target < 0, turning: false };
  }

  // Smoothstep easing for silky acceleration into the thin edge and cushioned settle
  const eased = u * u * (3 - 2 * u);
  const start = unit._turnStartFacing ?? target;
  const vf = start + (target - start) * eased;
  unit._visualFacing = vf;

  const mag = Math.max(TURN_EDGE_MIN, Math.min(1, Math.abs(vf)));
  const scaleY = 1 + (1 - mag) * 0.05;
  const flipX = vf < 0;
  return { visualFacing: vf, scaleX: mag, scaleY, flipX, turning: true };
}
