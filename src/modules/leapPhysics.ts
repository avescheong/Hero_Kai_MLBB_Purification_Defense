/**
 * Hero Kai MLBB Purification Defense — v8.36.0
 * Shared High-Arc Z-Jump Physics, Detached Shrinking Shadows & Touchdown-Gated Burst Engine
 *
 * Powers high-arc leaps for:
 *  - Hero Kai (combo3 76px spin-slam, ult 112px sky-drop)
 *  - Ironwood (105px Bastion Fortress Leap-Slam -> Aegis Dome)
 *  - Sunpetal (78px 360° Leap Volley)
 *  - Sage Lin (72px Celestial Lotus Hover-Drop -> Water-Lotus Sanctuary)
 *  - 4 Biome Guardians (94px Heavy Leap-Slam -> CUSTOM_20 Painted Floor Hazard)
 *  - 7 Bug Kings (104px Boss Dive-Ult -> CUSTOM_23 Painted Floor Eruption)
 */

export interface ZJumpEval {
  z: number;
  airborne: boolean;
  apexRatio: number;         // 0 at ground, 1 at peakZ
  shadowScale: number;       // 1.0 at ground -> ~0.38 at apex
  shadowAlpha: number;       // 1.0 at ground -> ~0.45 at apex
  landProgress: number;      // 0 while airborne, 0..1 after touchdown
  touchdownBurstAlpha: number; // strictly 0 while airborne, peaks right at touchdown
  scaleX: number;            // subtle stretch in air, heavy squash on landing
  scaleY: number;
}

export interface ZJumpOptions {
  touchdownAt?: number;      // normalized progress [0.55..0.85] when character hits ground (default 0.72)
  gravityExp?: number;       // < 1 gives snappy takeoff & hang-time before accelerating plunge (default 0.78)
  squashStrength?: number;   // landing squash magnitude (default 0.18)
}

/**
 * Pure deterministic Z-jump arc evaluator.
 */
export function evaluateZJumpArc(
  progress: number,
  peakZ: number,
  opts?: ZJumpOptions
): ZJumpEval {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const peak = Math.max(0, Number.isFinite(peakZ) ? peakZ : 0);
  const rawTd = opts?.touchdownAt;
  const td = Math.max(0.45, Math.min(0.88, typeof rawTd === "number" && Number.isFinite(rawTd) ? rawTd : 0.72));
  const rawG = opts?.gravityExp;
  const gExp = typeof rawG === "number" && Number.isFinite(rawG) && rawG > 0 ? rawG : 0.78;
  const rawSq = opts?.squashStrength;
  const sq = typeof rawSq === "number" && Number.isFinite(rawSq) && rawSq >= 0 ? rawSq : 0.18;

  if (peak <= 0) {
    return {
      z: 0,
      airborne: false,
      apexRatio: 0,
      shadowScale: 1,
      shadowAlpha: 1,
      landProgress: p >= td ? (p - td) / Math.max(0.01, 1 - td) : 0,
      touchdownBurstAlpha: p >= td ? Math.max(0, 1 - (p - td) / Math.max(0.01, 1 - td)) : 0,
      scaleX: 1,
      scaleY: 1,
    };
  }

  if (p < td) {
    const u = p / td;
    const arc = Math.sin(Math.pow(u, gExp) * Math.PI);
    const z = peak * arc;
    const shadowScale = Math.max(0.36, 1 - arc * 0.62);
    const shadowAlpha = Math.max(0.42, 1 - arc * 0.52);
    // Subtle vertical stretch during takeoff & plunge
    const stretch = Math.sin(u * Math.PI) * 0.09;
    return {
      z,
      airborne: z > 1.5,
      apexRatio: arc,
      shadowScale,
      shadowAlpha,
      landProgress: 0,
      touchdownBurstAlpha: 0,
      scaleX: 1 - stretch * 0.55,
      scaleY: 1 + stretch,
    };
  }

  const lp = Math.max(0, Math.min(1, (p - td) / Math.max(0.01, 1 - td)));
  const landSquash = Math.sin(lp * Math.PI);
  const burstAlpha = lp < 0.18 ? (lp / 0.18) : Math.max(0, 1 - (lp - 0.18) / 0.82);

  return {
    z: 0,
    airborne: false,
    apexRatio: 0,
    shadowScale: 1 + landSquash * 0.14,
    shadowAlpha: 1,
    landProgress: lp,
    touchdownBurstAlpha: burstAlpha,
    scaleX: 1 + landSquash * sq,
    scaleY: 1 - landSquash * (sq * 0.82),
  };
}

/**
 * Renders a high-impact isometric ground flash + shockwave ring strictly on touchdown.
 * Zero ctx.shadowBlur for 60 FPS stability.
 */
export function renderLandingImpactFlash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  landProgress: number,
  primaryColor: string,
  secondaryColor = "#ffffff"
): void {
  if (landProgress <= 0 || landProgress >= 0.92) return;
  const fade = Math.max(0, 1 - landProgress / 0.92);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.54);
  ctx.globalCompositeOperation = "lighter";

  // 1. Hot white-gold radial impact flash (first 40% of landing window)
  if (landProgress < 0.42) {
    const fA = (1 - landProgress / 0.42) * 0.72;
    const fR = radius * (0.65 + (landProgress / 0.42) * 0.55);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, fR);
    g.addColorStop(0, secondaryColor);
    g.addColorStop(0.42, primaryColor);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = fA;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, fR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Crisp expanding double shockwave ring
  const ringR = radius * (0.36 + landProgress * 0.95);
  ctx.globalAlpha = fade * 0.88;
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = Math.max(1.5, 5.5 * fade);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = fade * 0.65;
  ctx.strokeStyle = secondaryColor;
  ctx.lineWidth = Math.max(1, 2.8 * fade);
  ctx.beginPath();
  ctx.arc(0, 0, ringR * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws an isometric floor lock-on telegraph beneath airborne bosses / diving Bug Kings.
 */
export function renderAirborneFloorTelegraph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  airProgress: number,
  primaryColor: string,
  secondaryColor: string,
  time: number
): void {
  const p = Math.max(0, Math.min(1, airProgress));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.54);

  // Soft pulsing danger disc
  const g = ctx.createRadialGradient(0, 0, 6, 0, 0, radius);
  g.addColorStop(0, "rgba(255, 255, 255, 0.04)");
  g.addColorStop(0.75, primaryColor);
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.globalAlpha = 0.16 + p * 0.28;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Outer rotating dashed ring
  ctx.globalAlpha = 0.35 + p * 0.55;
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([16, 10]);
  ctx.save();
  ctx.rotate(time * 2.6);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner shrinking lock-on circle converging as boss plunges
  ctx.setLineDash([]);
  ctx.strokeStyle = secondaryColor;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(10, radius * (1 - p * 0.78)), 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * v8.38.0: Edge-triggered Z-jump takeoff & touchdown Web Audio SFX synchronizer.
 * Latches per-unit flags so each high-arc leap fires takeoff once on lift-off
 * and touchdown once strictly on landing, resetting cleanly once grounded.
 */
/**
 * v8.39.0: Computes clamped stereo pan [-0.85, +0.85] for an off-center Z-jump relative to focusX.
 */
export function computeStereoPan(unitX: number, focusX: number, halfSpan = 560): number {
  if (!Number.isFinite(unitX) || !Number.isFinite(focusX) || !Number.isFinite(halfSpan) || halfSpan <= 0) return 0;
  const raw = (unitX - focusX) / halfSpan;
  return Math.max(-0.85, Math.min(0.85, Math.round(raw * 100) / 100));
}

let _lastHapticMs = -9999;
export const TOUCHDOWN_HAPTIC_COOLDOWN_MS = 120;

/**
 * v8.39.0: Mobile touch-haptic pulse strictly on Z-jump touchdown slams.
 * Calm-Mode safe, mute safe, rate-limited (>= 120ms), and graceful no-op on desktop.
 */
export function triggerTouchdownHaptic(
  heavy: boolean,
  opts?: { calmMode?: boolean; muted?: boolean; nowMs?: number; vibrateFn?: (pattern: number | number[]) => boolean }
): boolean {
  if (opts?.calmMode || opts?.muted) return false;
  const now = opts?.nowMs ?? (typeof performance !== "undefined" ? performance.now() : Date.now());
  if (now - _lastHapticMs < TOUCHDOWN_HAPTIC_COOLDOWN_MS) return false;
  const vib = opts?.vibrateFn ?? (typeof navigator !== "undefined" && typeof navigator.vibrate === "function" ? navigator.vibrate.bind(navigator) : null);
  if (!vib) return false;
  _lastHapticMs = now;
  try {
    vib(heavy ? [24, 18, 36] : [16]);
    return true;
  } catch (_) {
    return false;
  }
}

export function resetTouchdownHapticCooldown(): void {
  _lastHapticMs = -9999;
}

export function syncLeapAudioTriggers(
  unit: Record<string, any> | null | undefined,
  jump: ZJumpEval | null | undefined,
  opts?: {
    heavy?: boolean;
    pan?: number;
    haptic?: boolean;
    calmMode?: boolean;
    landSfxName?: string;
    onSfx?: (name: string, sfxOpts?: { pan?: number }) => void;
  }
): "takeoff" | "land" | null {
  if (!unit) return null;
  if (!jump) {
    unit._leapTakeoffSfxFired = false;
    unit._leapLandSfxFired = false;
    return null;
  }
  const pan = (typeof opts?.pan === "number" && Number.isFinite(opts.pan)) ? Math.max(-0.85, Math.min(0.85, opts.pan)) : 0;
  const audio = (typeof window !== "undefined" ? (window as any).KaiMLBB?.AUDIO : null);
  const emit = (name: string) => {
    const sfxOpts = Math.abs(pan) > 0.02 ? { pan } : undefined;
    if (opts?.onSfx) {
      opts.onSfx(name, sfxOpts);
      return;
    }
    if (audio && typeof audio.sfx === "function") audio.sfx(name, sfxOpts);
  };
  const heavy = Boolean(opts?.heavy);
  if (jump.landProgress > 0 && !unit._leapLandSfxFired) {
    unit._leapLandSfxFired = true;
    unit._leapTakeoffSfxFired = true;
    emit(opts?.landSfxName || (heavy ? "leap_land_heavy" : "leap_land"));
    if (opts?.haptic !== false) {
      const isMuted = Boolean(audio && typeof audio.isMuted === "function" && audio.isMuted());
      triggerTouchdownHaptic(heavy, { calmMode: Boolean(opts?.calmMode), muted: isMuted });
    }
    return "land";
  }
  if (jump.airborne && !unit._leapTakeoffSfxFired) {
    unit._leapTakeoffSfxFired = true;
    emit(heavy ? "leap_takeoff_heavy" : "leap_takeoff");
    return "takeoff";
  }
  if (jump.landProgress === 0 && !jump.airborne) {
    unit._leapTakeoffSfxFired = false;
    unit._leapLandSfxFired = false;
  }
  return null;
}
