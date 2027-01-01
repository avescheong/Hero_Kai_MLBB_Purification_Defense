/**
 * Hero Kai MLBB Purification Defense — v8.23.0
 * Hero Turning-Pose Choreography & Tier-Scaled Skill VFX Engine
 *
 * Implements 5 dramatic 2.5D turning-pose sequences using the canonical 4x4 sprite sheet
 * (Row 0: Idle, Row 1: Run, Row 2: Combo C0-C3, Row 3: Magic/Recall/Triumph C0-C3)
 * plus T1 (Jade) -> T2 (Golden Lotus) -> T3 (Celestial Sovereign) evolving skill VFX.
 */

import { evaluateZJumpArc } from "../leapPhysics";
import { thinEdgeTurnScaleX } from "../turnSmoothing";

export type HeroTier = 1 | 2 | 3;

export type ChoreoKind =
  | "combo1"
  | "combo2"
  | "combo3"
  | "magic"
  | "teleport_arrive"
  | "parry"
  | "ascension";

export interface ChoreoState {
  kind: ChoreoKind;
  t: number;
  dur: number;
  dir: number; // +1 or -1 facing anchor at start
  ang: number; // aim angle in radians
  tier: HeroTier;
  fromTier?: HeroTier;
  skillSlot?: string;
}

export interface TierPalette {
  tier: HeroTier;
  name: string;
  primary: string;
  secondary: string;
  core: string;
  glow: string;
  ring: string;
}

export const TIER_PALETTES: Record<HeroTier, TierPalette> = {
  1: {
    tier: 1,
    name: "Jade Initiate",
    primary: "#34d399",
    secondary: "#6ee7b7",
    core: "#ecfdf5",
    glow: "rgba(52, 211, 153, 0.34)",
    ring: "#a7f3d0",
  },
  2: {
    tier: 2,
    name: "Golden Lotus",
    primary: "#fbbf24",
    secondary: "#fde047",
    core: "#fffbeb",
    glow: "rgba(251, 191, 36, 0.42)",
    ring: "#fcd34d",
  },
  3: {
    tier: 3,
    name: "Celestial Sovereign",
    primary: "#fde047",
    secondary: "#38bdf8",
    core: "#ffffff",
    glow: "rgba(56, 189, 248, 0.46)",
    ring: "#f472b6",
  },
};

export interface ChoreoPoseTransform {
  active: boolean;
  row: number;
  col: number;
  scaleX: number; // 2.5D horizontal turn foreshortening (signed: negative flips sprite)
  scaleY: number;
  offsetX: number;
  offsetY: number;
  rot: number;
  alpha: number;
  ghostCount: number;
  ghostSpread: number;
  auraIntensity: number;
  useAttack16?: boolean;
  zHeight?: number;
  shadowScale?: number;
  shadowAlpha?: number;
  touchdownLandP?: number;
  spinTheta?: number;
  spinDir?: number;
}

export function getHeroTier(k: any): HeroTier {
  if (!k) return 1;
  const items = (k.items && k.items.length) || (k.relics && k.relics.length) || 0;
  const lvl = k.level || 1;
  if (items >= 4 || lvl >= 8) return 3;
  if (items >= 2 || lvl >= 4) return 2;
  return 1;
}

export function getTierPalette(tier: HeroTier): TierPalette {
  return TIER_PALETTES[tier] || TIER_PALETTES[1];
}

export const KAI_ULT_ANIM_DUR = 1.35;

export function startChoreography(
  k: any,
  kind: ChoreoKind,
  opts?: { dur?: number; ang?: number; skillSlot?: string; fromTier?: HeroTier }
): ChoreoState {
  const defaultDurs: Record<ChoreoKind, number> = {
    combo1: 0.24,
    combo2: 0.42,
    combo3: 0.42,
    magic: 0.38,
    teleport_arrive: 0.48,
    parry: 0.36,
    ascension: 0.88,
  };
  const tier = getHeroTier(k);
  const fallbackDur = (kind === "magic" && opts?.skillSlot === "ult") ? KAI_ULT_ANIM_DUR : defaultDurs[kind];
  const state: ChoreoState = {
    kind,
    t: 0,
    dur: Math.max(0.12, opts?.dur ?? fallbackDur),
    dir: k.facing >= 0 ? 1 : -1,
    ang: opts?.ang ?? (k.swingAng ?? (k.facing >= 0 ? 0 : Math.PI)),
    tier,
    fromTier: opts?.fromTier,
    skillSlot: opts?.skillSlot,
  };
  k.choreo = state;
  return state;
}

export function tickChoreography(k: any, dt: number): { ascendedTo: HeroTier | null } {
  const curTier = getHeroTier(k);
  let ascendedTo: HeroTier | null = null;
  if (typeof k._lastChoreoTier === "number" && curTier > k._lastChoreoTier) {
    ascendedTo = curTier;
    startChoreography(k, "ascension", { fromTier: k._lastChoreoTier as HeroTier });
  }
  k._lastChoreoTier = curTier;

  if (!Number.isFinite(dt) || dt <= 0) return { ascendedTo };
  const ch: ChoreoState | null = k.choreo || null;
  if (ch) {
    ch.t += dt;
    if (ch.t >= ch.dur) {
      k.choreo = null;
    }
  }
  return { ascendedTo };
}

/**
 * Smooth 2.5D horizontal turn helper (v8.48.0 thin-edge upgrade).
 * Delegates to thinEdgeTurnScaleX (0.07 edge floor) so spins glide cleanly across 90°/270°.
 */
export function turnScaleX(theta: number, baseDir: number): number {
  return thinEdgeTurnScaleX(theta, baseDir);
}

/**
 * Computes the active turning-pose sprite frame & transform for Hero Kai.
 * Recall channel (k.recallTimer > 0) is handled directly as a progressive vortex turn.
 */
export function drawVfxQuad2x2(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  quad: number,
  x: number,
  y: number,
  w: number,
  h: number,
  rot = 0,
  alpha = 1,
  comp: GlobalCompositeOperation = "source-over",
  scaleY = 1
): boolean {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  const col = quad % 2;
  const row = Math.floor(quad / 2);
  const qw = img.naturalWidth / 2;
  const qh = img.naturalHeight / 2;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.globalCompositeOperation = comp;
  ctx.translate(x, y);
  ctx.scale(1, scaleY);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(img, col * qw, row * qh, qw, qh, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}

export function evaluateChoreographyPose(k: any, time: number): ChoreoPoseTransform | null {
  const baseDir = k.facing >= 0 ? 1 : -1;

  // 1. Progressive Petal-Vortex Recall Channel (3.2s -> 0s)
  if (k.recallTimer > 0) {
    const pct = Math.max(0, Math.min(1, 1 - k.recallTimer / 3.2));
    // Accelerating spin: slow meditative rotation early -> fast radiant vortex in final 0.7s
    const spinCycles = pct * 1.6 + Math.pow(pct, 2.8) * 3.8;
    const theta = spinCycles * Math.PI * 2;
    const sx = turnScaleX(theta, baseDir);
    const lift = -8 - pct * 16 - (pct > 0.78 ? Math.pow((pct - 0.78) / 0.22, 2) * 34 : 0);
    const col = pct > 0.70 ? 0 : 3;
    const stretchY = pct > 0.80 ? 1 + ((pct - 0.80) / 0.20) * 0.28 : 1 + Math.sin(time * 7) * 0.025;
    const alpha = pct > 0.90 ? Math.max(0.18, 1 - (pct - 0.90) / 0.10 * 0.82) : 1;
    return {
      active: true,
      row: 3,
      col,
      scaleX: sx * (pct > 0.82 ? (1 - (pct - 0.82) * 1.4) : 1),
      scaleY: stretchY,
      offsetX: 0,
      offsetY: lift,
      rot: Math.sin(theta) * 0.08 * baseDir,
      alpha,
      ghostCount: pct > 0.55 ? 3 : 2,
      ghostSpread: 0.35 + pct * 0.45,
      auraIntensity: 0.4 + pct * 0.9,
      spinTheta: theta,
      spinDir: baseDir,
    };
  }

  const ch: ChoreoState | null = k.choreo || null;
  if (!ch) return null;

  const p = Math.max(0, Math.min(1, ch.t / Math.max(0.01, ch.dur)));
  const d = ch.dir >= 0 ? 1 : -1;

  // 2. Hit 1: Dedicated 16-Frame Row 0 — Forward Sacred Fire Slash (staff locked right)
  if (ch.kind === "combo1") {
    const ease = Math.sin(p * Math.PI);
    const col = Math.min(3, Math.floor(p * 4));
    return {
      active: true,
      row: 0,
      col,
      scaleX: d * (1 + ease * 0.07),
      scaleY: 1 - ease * 0.04,
      offsetX: Math.cos(ch.ang) * ease * 15,
      offsetY: Math.sin(ch.ang) * ease * 15 - ease * 2,
      rot: d * (0.10 - p * 0.18),
      alpha: 1,
      ghostCount: ch.tier >= 2 ? 1 : 0,
      ghostSpread: 0.22,
      auraIntensity: 0.34 + ch.tier * 0.14,
      useAttack16: true,
    };
  }

  // 3. Hit 2: Pure-Code 360° Airborne Paper-Turn Spin (v8.48.1 — matches reference paper-turn video)
  if (ch.kind === "combo2") {
    if (p < 0.14) {
      const t1 = p / 0.14;
      return {
        active: true,
        row: 1,
        col: 0,
        scaleX: d * (1 + t1 * 0.06),
        scaleY: 1 - t1 * 0.07,
        offsetX: Math.cos(ch.ang) * t1 * 8,
        offsetY: Math.sin(ch.ang) * t1 * 6,
        rot: -d * 0.08 * t1,
        alpha: 1,
        ghostCount: 0,
        ghostSpread: 0.24,
        auraIntensity: 0.42 + ch.tier * 0.12,
        useAttack16: true,
        zHeight: 0,
        shadowScale: 1,
        shadowAlpha: 0.48,
      };
    }
    if (p < 0.86) {
      const sp = (p - 0.14) / 0.72;
      const theta = sp * Math.PI * 2;
      const hopArc = Math.sin(sp * Math.PI);
      const zH = hopArc * 34;
      const edgePinch = Math.abs(Math.sin(theta));
      const sx = turnScaleX(theta, d) * (1 + hopArc * 0.04);
      const sy = 1 + edgePinch * 0.07 - hopArc * 0.02;
      const col = sp < 0.30 ? 1 : (sp < 0.72 ? 2 : 3);
      return {
        active: true,
        row: 1,
        col,
        scaleX: sx,
        scaleY: sy,
        offsetX: Math.cos(ch.ang) * (8 + hopArc * 12),
        offsetY: Math.sin(ch.ang) * (6 + hopArc * 8) - zH,
        rot: Math.sin(theta) * 0.10 * d,
        alpha: 1,
        ghostCount: 2,
        ghostSpread: 0.34,
        auraIntensity: 0.62 + ch.tier * 0.16,
        useAttack16: true,
        zHeight: zH,
        shadowScale: 1 - hopArc * 0.34,
        shadowAlpha: 0.48 - hopArc * 0.16,
        spinTheta: theta,
        spinDir: d,
      };
    }
    const lp = (p - 0.86) / 0.14;
    const landBounce = Math.sin(lp * Math.PI);
    return {
      active: true,
      row: 1,
      col: 3,
      scaleX: d * (1 + landBounce * 0.08),
      scaleY: 1 - landBounce * 0.07,
      offsetX: Math.cos(ch.ang) * (8 * (1 - lp)),
      offsetY: Math.sin(ch.ang) * (6 * (1 - lp)),
      rot: d * 0.04 * (1 - lp),
      alpha: 1,
      ghostCount: 0,
      ghostSpread: 0.24,
      auraIntensity: 0.35 * (1 - lp),
      useAttack16: true,
      zHeight: 0,
      shadowScale: 1,
      shadowAlpha: 0.48,
    };
  }

  // 4. Hit 3 (Empowered): v8.36.0 76px High-Arc 360° Wind Typhoon Spin-Slam + Touchdown Earth Crack
  if (ch.kind === "combo3") {
    const jump = evaluateZJumpArc(p, 76, { touchdownAt: 0.70, gravityExp: 0.76, squashStrength: 0.20 });
    const col = Math.min(3, Math.floor(p * 4));
    return {
      active: true,
      row: 2,
      col,
      scaleX: d * jump.scaleX,
      scaleY: jump.scaleY,
      offsetX: Math.cos(ch.ang) * Math.sin(p * Math.PI) * 24,
      offsetY: Math.sin(ch.ang) * Math.sin(p * Math.PI) * 22 - jump.z,
      rot: d * (jump.airborne ? Math.sin(p * Math.PI * 2.4) * 0.18 : 0.16 * (1 - jump.landProgress)),
      alpha: 1,
      ghostCount: ch.tier >= 2 ? 3 : 2,
      ghostSpread: 0.42,
      auraIntensity: 0.88 + ch.tier * 0.18,
      useAttack16: true,
      zHeight: jump.z,
      shadowScale: jump.shadowScale,
      shadowAlpha: jump.shadowAlpha,
      touchdownLandP: jump.landProgress,
    };
  }

  // 5. Magic Focus Turn (S1, S2 Launch, Status Hex) + v8.29.0 Heroic Skyward Ultimate Ascension Pose
  if (ch.kind === "magic") {
    const isUlt = ch.skillSlot === "ult";
    if (isUlt) {
      // v8.44.0: 16-Frame Attack16 112px High-Arc Heroic Sky-Drop Ultimate (walk-sheet fallback still bans Row 3 Col 2!)
      // Phase 1 (0..0.18): Attack16 Row 3 Col 0 -> Col 1 (channel windup & launch)
      // Phase 2 (0.18..0.76): 112px skyward apex cycling Attack16 Row 3 Col 1 -> Col 2 -> Col 3 -> Row 2 Col 1
      // Phase 3 (0.76..1.0): Heavy touchdown slam Attack16 Row 2 Col 2 -> Row 2 Col 3
      const jump = evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 });
      let row = 3, col = 1, sx = d * jump.scaleX, sy = jump.scaleY, rot = 0;
      let ultSpinTheta: number | undefined;
      if (p < 0.18) {
        const t1 = p / 0.18;
        row = 3; col = t1 < 0.5 ? 0 : 1;
        sx = d * (1 + t1 * 0.06);
        sy = 1 - t1 * 0.06;
        rot = -d * 0.05 * t1;
      } else if (p < 0.76) {
        const t2 = (p - 0.18) / 0.58;
        if (t2 < 0.28) { row = 3; col = 1; }
        else if (t2 < 0.56) { row = 3; col = 3; }
        else if (t2 < 0.78) { row = 2; col = 0; }
        else { row = 2; col = 1; }
        // v8.46.3: Recall-Vortex accelerating 3-revolution 2.5D spin (lands cleanly at cos(6π)=+1 facing d)
        const spinCycles = t2 * 1.15 + Math.pow(t2, 2.0) * 1.85;
        const theta = spinCycles * Math.PI * 2;
        ultSpinTheta = theta;
        sx = turnScaleX(theta, d) * (1.04 + jump.apexRatio * 0.12) * jump.scaleX;
        sy = (1.02 + jump.apexRatio * 0.08) * jump.scaleY;
        rot = Math.sin(theta) * 0.09 * d - d * 0.05 * jump.apexRatio;
      } else {
        const t3 = (p - 0.76) / 0.24;
        row = 2; col = t3 < 0.45 ? 2 : 3;
        sx = d * jump.scaleX;
        sy = jump.scaleY;
        rot = d * 0.06 * (1 - jump.landProgress);
      }
      return {
        active: true,
        row,
        col,
        scaleX: sx,
        scaleY: sy,
        offsetX: 0,
        offsetY: -jump.z,
        rot,
        alpha: 1,
        ghostCount: p >= 0.18 && p < 0.76 ? 3 : 0,
        ghostSpread: 0.36,
        auraIntensity: 0.98 + ch.tier * 0.14,
        useAttack16: true,
        zHeight: jump.z,
        shadowScale: jump.shadowScale,
        shadowAlpha: jump.shadowAlpha,
        touchdownLandP: jump.landProgress,
        spinTheta: ultSpinTheta,
        spinDir: d,
      };
    }
    const isS1 = ch.skillSlot === "s1" || !ch.skillSlot;
    if (isS1) {
      const lift = -Math.sin(p * Math.PI) * 10;
      const col = Math.min(3, Math.floor(p * 4));
      return {
        active: true,
        row: 3,
        col,
        scaleX: d * (1 + Math.sin(p * Math.PI) * 0.07),
        scaleY: 1 + Math.sin(p * Math.PI) * 0.06,
        offsetX: Math.cos(ch.ang) * Math.sin(p * Math.PI) * 10,
        offsetY: Math.sin(ch.ang) * Math.sin(p * Math.PI) * 10 + lift,
        rot: d * Math.sin(p * Math.PI) * -0.06,
        alpha: 1,
        ghostCount: ch.tier >= 2 ? 2 : 1,
        ghostSpread: 0.28,
        auraIntensity: 0.72 + ch.tier * 0.15,
        useAttack16: true,
      };
    }
    const theta = Math.pow(p, 0.82) * Math.PI * 2;
    const lift = -Math.sin(p * Math.PI) * 11;
    const row = p < 0.76 ? 3 : 2;
    const col = p < 0.42 ? 0 : (p < 0.76 ? 1 : 2);
    return {
      active: true,
      row,
      col,
      scaleX: turnScaleX(theta, d) * (1 + Math.sin(p * Math.PI) * 0.08),
      scaleY: 1 + Math.sin(p * Math.PI) * 0.06,
      offsetX: Math.cos(ch.ang) * Math.sin(p * Math.PI) * 10,
      offsetY: Math.sin(ch.ang) * Math.sin(p * Math.PI) * 10 + lift,
      rot: d * Math.sin(theta) * 0.10,
      alpha: 1,
      ghostCount: 3,
      ghostSpread: 0.30,
      auraIntensity: 0.65 + ch.tier * 0.12,
      spinTheta: theta,
      spinDir: d,
    };
  }

  // 6. Teleport / Recall Heroic Arrival Landing
  if (ch.kind === "teleport_arrive") {
    const dropP = Math.min(1, p / 0.42);
    const landP = Math.max(0, (p - 0.42) / 0.58);
    const dropY = -(1 - dropP * dropP) * 44;
    const theta = (1 - Math.min(1, p / 0.65)) * Math.PI * 2;
    const impactSquash = landP > 0 && landP < 0.55 ? Math.sin((landP / 0.55) * Math.PI) : 0;
    const row = p < 0.72 ? 3 : 2;
    const col = p < 0.38 ? 0 : (p < 0.72 ? 1 : 3);
    return {
      active: true,
      row,
      col,
      scaleX: turnScaleX(theta, d) * (1 + impactSquash * 0.22),
      scaleY: (dropP < 1 ? 1.14 : 1 - impactSquash * 0.18),
      offsetX: 0,
      offsetY: dropY,
      rot: d * Math.sin(theta) * 0.09,
      alpha: Math.min(1, 0.35 + p * 2.4),
      ghostCount: 3,
      ghostSpread: 0.36,
      auraIntensity: 1.0 - p * 0.65,
      spinTheta: theta,
      spinDir: d,
    };
  }

  // 7. Clutch Parry Counter-Turn
  if (ch.kind === "parry") {
    const theta = Math.sin(p * Math.PI) * Math.PI; // snappy 180° deflection pivot & snap back
    const pulse = Math.sin(p * Math.PI);
    const col = p < 0.35 ? 0 : 2;
    const row = 2;
    return {
      active: true,
      row,
      col,
      scaleX: turnScaleX(theta, d) * (1 + pulse * 0.12),
      scaleY: 1 + pulse * 0.06,
      offsetX: -d * pulse * 6,
      offsetY: -pulse * 8,
      rot: -d * pulse * 0.16,
      alpha: 1,
      ghostCount: 2,
      ghostSpread: 0.32,
      auraIntensity: 0.95,
      spinTheta: theta,
      spinDir: d,
    };
  }

  // 8. T2 / T3 Tier Ascension Spin (720° Levitating Evolution)
  if (ch.kind === "ascension") {
    const theta = Math.pow(p, 0.85) * Math.PI * 4; // full 720° double spin
    const lift = -Math.sin(p * Math.PI) * 32;
    const row = p < 0.72 ? 3 : 2;
    const col = p < 0.34 ? 3 : (p < 0.56 ? 0 : (p < 0.72 ? 1 : 2));
    const flare = p > 0.65 ? Math.sin(((p - 0.65) / 0.35) * Math.PI) : 0;
    return {
      active: true,
      row,
      col,
      scaleX: turnScaleX(theta, d) * (1 + flare * 0.16),
      scaleY: 1 + Math.sin(p * Math.PI) * 0.10 + flare * 0.08,
      offsetX: 0,
      offsetY: lift,
      rot: Math.sin(theta) * 0.08,
      alpha: 1,
      ghostCount: 3,
      ghostSpread: 0.50,
      auraIntensity: 1.25,
      spinTheta: theta,
      spinDir: d,
    };
  }

  return null;
}

/**
 * Draws ground rings, petal vortexes, and ascension pillars UNDER Hero Kai.
 * Zero ctx.shadowBlur for silky 60fps Canvas performance.
 */
/**
 * v8.46.4: Compute T3 sky-lightning & floor-spark strike point cleanly IN FRONT of Hero Kai
 * so descending sky bolts and ground sparks NEVER overlap Hero Kai's body silhouette.
 */
