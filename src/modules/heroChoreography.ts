/**
 * Hero Kai MLBB Purification Defense — v8.23.0
 * Hero Turning-Pose Choreography & Tier-Scaled Skill VFX Engine
 *
 * Implements 5 dramatic 2.5D turning-pose sequences using the canonical 4x4 sprite sheet
 * (Row 0: Idle, Row 1: Run, Row 2: Combo C0-C3, Row 3: Magic/Recall/Triumph C0-C3)
 * plus T1 (Jade) -> T2 (Golden Lotus) -> T3 (Celestial Sovereign) evolving skill VFX.
 */

import { evaluateZJumpArc, renderLandingImpactFlash } from "./leapPhysics";
import { thinEdgeTurnScaleX } from "./turnSmoothing";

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
function drawVfxQuad2x2(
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
export function computeT3ForwardStrikePoint(
  kaiX: number,
  kaiY: number,
  ang: number,
  facing: number = 1
): { x: number; y: number; fwdSign: number } {
  const safeAng = Number.isFinite(ang) ? ang : (facing < 0 ? Math.PI : 0);
  const ux = Math.cos(safeAng);
  const uy = Math.sin(safeAng);
  const dirSign = Math.abs(ux) >= 0.12 ? (ux >= 0 ? 1 : -1) : (facing < 0 ? -1 : 1);
  let x = kaiX + ux * 124;
  const y = kaiY + uy * 68 + 8;
  // If aiming steeply down/diagonally such that vertical sky bolts would pass through Kai's torso,
  // shift strikeX outward in Kai's facing direction for >=92px horizontal clearance.
  if (Math.abs(x - kaiX) < 92 && y > kaiY - 46) {
    x = kaiX + dirSign * 92;
  }
  return { x, y, fwdSign: x >= kaiX ? 1 : -1 };
}

/**
 * v8.46.4: Enhanced T3 crackling floor electricity arcs, cross-sparks & hopping spark motes,
 * strictly forward-biased so zero sparks overlap Hero Kai.
 */
function renderT3FloorElectricitySparks(
  ctx: CanvasRenderingContext2D,
  ix: number,
  iy: number,
  fwdSign: number,
  eFade: number,
  ep: number,
  isPostLand: boolean,
  flickerSeed: number
) {
  if (eFade <= 0.01) return;
  ctx.save();
  ctx.translate(ix, iy);
  ctx.scale(1, 0.50);

  // Electrified ground double-ring (kept compact toward Kai, wider forward)
  const eRad = (isPostLand ? 62 + Math.min(0.34, ep * 0.34) * 112 : 34 + ep * 38);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = eFade * 0.42;
  ctx.strokeStyle = "#0369a1";
  ctx.lineWidth = 11.5;
  ctx.beginPath();
  ctx.arc(fwdSign * 14, 0, eRad * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = eFade * 0.68;
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.arc(fwdSign * 14, 0, eRad * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = eFade * 0.92;
  ctx.strokeStyle = "#e0f2fe";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(fwdSign * 14, 0, eRad * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // 16 crackling branching floor electricity arcs skittering outward (capped toward Kai to guarantee 0% hero overlap)
  const arcCount = 16;
  const tipCoords: Array<{ x: number; y: number }> = [];
  for (let ai = 0; ai < arcCount; ai++) {
    const baseAng = (ai * Math.PI * 2) / arcCount + ((flickerSeed * 0.41 + ai * 1.17) % 0.42);
    const towardKai = Math.cos(baseAng) * fwdSign < -0.15;
    const rawLen = (isPostLand ? 96 : 62) * (0.76 + ((ai * 17 + flickerSeed * 13) % 5) * 0.11);
    const maxLen = towardKai ? Math.min(rawLen, 50) : rawLen;
    const midA1 = baseAng + (((ai + flickerSeed) % 2 === 0 ? 1 : -1) * 0.25);
    const midA2 = baseAng + (((ai + flickerSeed) % 2 === 0 ? -1 : 1) * 0.22);
    const x0 = Math.cos(baseAng) * 8;
    const y0 = Math.sin(baseAng) * 8;
    const x1 = Math.cos(midA1) * maxLen * 0.36;
    const y1 = Math.sin(midA1) * maxLen * 0.36;
    const x2 = Math.cos(midA2) * maxLen * 0.70;
    const y2 = Math.sin(midA2) * maxLen * 0.70;
    const x3 = Math.cos(baseAng) * maxLen;
    const y3 = Math.sin(baseAng) * maxLen;
    tipCoords.push({ x: x2, y: y2 });

    // Dark contrast backing so electricity reads crisply over bright sunlit marble
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = eFade * 0.78;
    ctx.strokeStyle = ai % 3 === 0 ? "#b45309" : "#0369a1";
    ctx.lineWidth = 7.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    // Electric plasma stroke
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = eFade * 0.94;
    ctx.strokeStyle = ai % 3 === 0 ? "#fde047" : "#38bdf8";
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    // White hot inner filament
    ctx.globalAlpha = eFade;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    // Secondary crackling fork off segment 2
    const fAng = baseAng + ((ai % 2 === 0 ? 1 : -1) * 0.60);
    const fLen = towardKai ? maxLen * 0.18 : maxLen * 0.32;
    ctx.globalAlpha = eFade * 0.82;
    ctx.strokeStyle = ai % 2 === 0 ? "#7dd3fc" : "#fde047";
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 + Math.cos(fAng) * fLen, y2 + Math.sin(fAng) * fLen);
    ctx.stroke();
  }

  // Tangential cross-sparks jumping between adjacent floor arcs (electrified ground web)
  for (let ci = 0; ci < tipCoords.length; ci += 2) {
    const a = tipCoords[ci];
    const b = tipCoords[(ci + 1) % tipCoords.length];
    if (!a || !b) continue;
    if ((a.x * fwdSign < -42) || (b.x * fwdSign < -42)) continue;
    const mx = (a.x + b.x) * 0.5 + (((ci + flickerSeed) % 2 === 0 ? 1 : -1) * 9);
    const my = (a.y + b.y) * 0.5 + (((ci + flickerSeed) % 3 === 0 ? -7 : 7));
    ctx.globalAlpha = eFade * 0.78;
    ctx.strokeStyle = ci % 4 === 0 ? "#fde047" : "#bae6fd";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(mx, my);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // 24 hopping floor electricity spark motes (biased forward in front of Kai)
  for (let si = 0; si < 24; si++) {
    const sAng = (si * 2.39996) + flickerSeed * 0.45;
    const towardKai = Math.cos(sAng) * fwdSign < -0.1;
    const sDist = (16 + ((si * 31 + flickerSeed * 19) % (towardKai ? 36 : 86))) * (isPostLand ? 1.15 : 0.78);
    const sxp = Math.cos(sAng) * sDist + fwdSign * 10;
    const syp = Math.sin(sAng) * sDist;
    const sr = 2.6 + ((si + flickerSeed) % 3) * 1.25;
    ctx.globalAlpha = eFade * 0.96;
    ctx.fillStyle = si % 3 === 0 ? "#fde047" : (si % 2 === 0 ? "#7dd3fc" : "#ffffff");
    ctx.beginPath();
    ctx.arc(sxp, syp, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * v8.46.4: Enhanced T3 Sky-to-Ground Multi-Bolt Lightning Storm + Upward Floor Electricity Sparks,
 * positioned strictly IN FRONT of Hero Kai (zero overlap with Hero Kai).
 */
function renderT3SkyLightningStorm(
  ctx: CanvasRenderingContext2D,
  strikeX: number,
  strikeY: number,
  fwdSign: number,
  lAlpha: number,
  descendFrac: number,
  lp: number,
  seed: number,
  impactImg?: HTMLImageElement | null,
  tier: HeroTier = 3
) {
  if (lAlpha <= 0.01) return;
  const skyTopY = strikeY - 440;
  const boltBottomY = skyTopY + (strikeY - skyTopY) * descendFrac;

  // 1. Forward-biased Painted Sky-to-Ground Lightning Pillars (CUSTOM_21 Q3) — never overlapping Hero Kai
  if (impactImg && descendFrac >= 0.45) {
    const pW = 140;
    const pH = 310;
    drawVfxQuad2x2(ctx, impactImg, 3, strikeX, strikeY - pH * 0.44, pW, pH, 0, lAlpha * 0.96, "lighter", 1);
    drawVfxQuad2x2(ctx, impactImg, 3, strikeX + fwdSign * 38, strikeY - pH * 0.40, pW * 0.68, pH * 0.88, fwdSign * 0.10, lAlpha * 0.72, "lighter", 1);
    drawVfxQuad2x2(ctx, impactImg, 3, strikeX + fwdSign * 68, strikeY - pH * 0.34, pW * 0.54, pH * 0.78, fwdSign * 0.16, lAlpha * 0.56, "lighter", 1);
  }

  // 2. Crisp Multi-Bolt Jagged Sky-to-Ground Lightning Storm + Sky Storm Flare + Forked Branches
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Broad radial sky-crack canopy flare high above the strike zone
  const skyCenterX = strikeX + fwdSign * 22;
  const skyR = 92 * (0.88 + Math.sin(lp * Math.PI) * 0.24);
  const skyGrad = ctx.createRadialGradient(skyCenterX, skyTopY + 18, 4, skyCenterX, skyTopY + 18, skyR);
  skyGrad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
  skyGrad.addColorStop(0.38, "rgba(186, 230, 253, 0.56)");
  skyGrad.addColorStop(0.72, "rgba(56, 189, 248, 0.24)");
  skyGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.globalAlpha = lAlpha;
  ctx.fillStyle = skyGrad;
  ctx.beginPath();
  ctx.arc(skyCenterX, skyTopY + 18, skyR, 0, Math.PI * 2);
  ctx.fill();

  const drawSkyBolt = (
    topOx: number,
    botOx: number,
    widthScale: number,
    boltAlpha: number,
    boltSeed: number,
    goldTint: boolean = false
  ) => {
    const segs = 9;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const by = skyTopY + (boltBottomY - skyTopY) * t;
      const baseX = strikeX + topOx + (botOx - topOx) * t;
      const jitterAmp = (i === 0 || i === segs) ? 0 : 25 * Math.sin(t * Math.PI);
      const jDir = ((i * 7 + boltSeed * 11) % 2 === 0) ? 1 : -1;
      const jMag = 0.42 + (((i * 13 + boltSeed * 5) % 10) / 10) * 0.58;
      pts.push({ x: baseX + jDir * jitterAmp * jMag, y: by });
    }
    // Outer electric aura
    ctx.globalAlpha = boltAlpha * 0.58;
    ctx.strokeStyle = goldTint ? "#facc15" : "#38bdf8";
    ctx.lineWidth = 14.0 * widthScale;
    ctx.beginPath();
    pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
    ctx.stroke();

    // Mid high-voltage glow
    ctx.globalAlpha = boltAlpha * 0.90;
    ctx.strokeStyle = goldTint ? "#fef08a" : "#bae6fd";
    ctx.lineWidth = 6.2 * widthScale;
    ctx.beginPath();
    pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
    ctx.stroke();

    // Pure white hot core
    ctx.globalAlpha = boltAlpha;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.6 * widthScale;
    ctx.beginPath();
    pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
    ctx.stroke();

    // Forked side branches crackling off the descending trunk (biased forward away from Kai)
    for (let b = 2; b <= 7; b += 2) {
      const origin = pts[b];
      if (!origin) continue;
      const dirB = (b % 4 === 2) ? fwdSign : (((b + boltSeed) % 2 === 0) ? fwdSign : -fwdSign * 0.55);
      const bx1 = origin.x + dirB * 32;
      const by1 = origin.y + 30;
      const bx2 = bx1 + dirB * 24;
      const by2 = by1 + 32;
      ctx.globalAlpha = boltAlpha * 0.78;
      ctx.strokeStyle = goldTint ? "#fde047" : "#7dd3fc";
      ctx.lineWidth = 3.0 * widthScale;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();

      ctx.globalAlpha = boltAlpha * 0.95;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.25 * widthScale;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();
    }
  };

  // Dramatic descending sky bolts — strictly in front of Hero Kai (0% hero overlap across T1/T2/T3)
  drawSkyBolt(0, 0, tier === 3 ? 1.18 : (tier === 2 ? 1.02 : 0.90), lAlpha, seed, false);
  drawSkyBolt(fwdSign * 30, fwdSign * 28, tier === 3 ? 0.86 : 0.72, lAlpha * 0.90, seed + 3, true);
  if (tier >= 2) {
    drawSkyBolt(fwdSign * 60, fwdSign * 54, 0.70, lAlpha * 0.84, seed + 7, false);
  }
  if (tier >= 3) {
    drawSkyBolt(-fwdSign * 16, -fwdSign * 16, 0.72, lAlpha * 0.82, seed + 11, false);
    drawSkyBolt(fwdSign * 48, fwdSign * 14, 0.64, lAlpha * 0.78, seed + 17, true);
  }

  // Ground strike electric flash + 16 upward-hopping crackling floor spark needles (in front of Kai)
  if (descendFrac >= 0.88) {
    const gFlashR = 78 * lAlpha;
    ctx.save();
    ctx.translate(strikeX + fwdSign * 14, strikeY);
    ctx.scale(1.42, 0.56);
    const gGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, gFlashR);
    gGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    gGrad.addColorStop(0.38, "rgba(125, 211, 252, 0.50)");
    gGrad.addColorStop(0.72, "rgba(253, 224, 71, 0.24)");
    gGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.globalAlpha = lAlpha;
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.arc(0, 0, gFlashR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const needleCount = 16;
    for (let ni = 0; ni < needleCount; ni++) {
      const nAng = -Math.PI + (ni / Math.max(1, needleCount - 1)) * Math.PI + ((seed % 3) - 1) * 0.08;
      const towardKai = Math.cos(nAng) * fwdSign < -0.2;
      const rawDist = (32 + ((ni * 23 + seed * 11) % 48)) * (0.70 + lp * 0.55);
      const nDist = towardKai ? Math.min(rawDist, 42) : rawDist;
      const ox = strikeX + fwdSign * 10 + Math.cos(nAng) * 10;
      const nx1 = strikeX + fwdSign * 10 + Math.cos(nAng) * nDist * 0.46;
      const ny1 = strikeY + Math.sin(nAng) * nDist * 0.42 - 12;
      const nx2 = strikeX + fwdSign * 10 + Math.cos(nAng) * nDist;
      const ny2 = strikeY + Math.sin(nAng) * nDist * 0.54 - 6;

      ctx.globalAlpha = lAlpha * 0.94;
      ctx.strokeStyle = ni % 3 === 0 ? "#fde047" : (ni % 2 === 0 ? "#38bdf8" : "#bae6fd");
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ox, strikeY);
      ctx.lineTo(nx1, ny1);
      ctx.lineTo(nx2, ny2);
      ctx.stroke();

      ctx.globalAlpha = lAlpha;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(ox, strikeY);
      ctx.lineTo(nx1, ny1);
      ctx.lineTo(nx2, ny2);
      ctx.stroke();
    }
  }
  ctx.restore();
}


/**
 * v8.48.2: Tier-scaled Hit 3 ("combo3") Grand Thunder profiles.
 * T1 = Thin Yellow Thunder | T2 = Thicker Solar-Gold Thunder | T3 = Grand Blue + White + Yellow Storm.
 */
export interface Combo3ThunderProfile {
  tier: HeroTier;
  trunkWidth: number;
  boltCount: number;
  forkCount: number;
  needleCount: number;
  mistCount: number;
  haloColor: string;
  outerColor: string;
  midColor: string;
  coreColor: string;
  accentColor: string;
  groundRimColor: string;
  hasBluePlasma: boolean;
  hasGoldBraid: boolean;
}

export function getCombo3ThunderProfile(tier: HeroTier): Combo3ThunderProfile {
  if (tier === 1) {
    return {
      tier: 1,
      trunkWidth: 3.2,
      boltCount: 2,
      forkCount: 4,
      needleCount: 14,
      mistCount: 16,
      haloColor: "#d97706",
      outerColor: "#fbbf24",
      midColor: "#fef08a",
      coreColor: "#fffbeb",
      accentColor: "#fde047",
      groundRimColor: "rgba(250, 204, 21, 0.34)",
      hasBluePlasma: false,
      hasGoldBraid: false,
    };
  }
  if (tier === 2) {
    return {
      tier: 2,
      trunkWidth: 6.0,
      boltCount: 3,
      forkCount: 6,
      needleCount: 20,
      mistCount: 26,
      haloColor: "#ea580c",
      outerColor: "#f59e0b",
      midColor: "#fde047",
      coreColor: "#ffffff",
      accentColor: "#fef08a",
      groundRimColor: "rgba(245, 158, 11, 0.44)",
      hasBluePlasma: false,
      hasGoldBraid: true,
    };
  }
  return {
    tier: 3,
    trunkWidth: 8.4,
    boltCount: 5,
    forkCount: 9,
    needleCount: 28,
    mistCount: 44,
    haloColor: "#1d4ed8",
    outerColor: "#38bdf8",
    midColor: "#bae6fd",
    coreColor: "#ffffff",
    accentColor: "#fde047",
    groundRimColor: "rgba(56, 189, 248, 0.48)",
    hasBluePlasma: true,
    hasGoldBraid: true,
  };
}

function thunderHash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates an organic multi-level midpoint-displacement jagged bolt path (17 vertices).
 */
function buildOrganicThunderPath(
  topX: number,
  topY: number,
  botX: number,
  botY: number,
  swayAmp: number,
  seed: number
): Array<{ x: number; y: number }> {
  let pts: Array<{ x: number; y: number }> = [
    { x: topX, y: topY },
    { x: botX, y: botY },
  ];
  let amp = swayAmp;
  for (let level = 0; level < 4; level++) {
    const next: Array<{ x: number; y: number }> = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const r = thunderHash01(seed * 53.7 + level * 19.3 + i * 7.13) * 2 - 1;
      const tNorm = (i + 0.5) / (pts.length - 1);
      const env = Math.sin(tNorm * Math.PI);
      const dx = r * amp * (0.45 + env * 0.72);
      const dy = (thunderHash01(seed * 29.1 + level * 11.7 + i * 13.3) - 0.5) * (amp * 0.14);
      next.push({ x: mx + dx, y: my + dy });
      next.push(b);
    }
    pts = next;
    amp *= 0.54;
  }
  return pts;
}

/**
 * Renders a tapered 4-layer optical plasma bolt across [revealStart..revealEnd].
 */
function strokeTaperedPlasmaBolt(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  revealStart: number,
  revealEnd: number,
  baseWidth: number,
  alpha: number,
  haloColor: string,
  outerColor: string,
  midColor: string,
  coreColor: string
) {
  if (pts.length < 2 || alpha <= 0.01 || revealEnd <= revealStart + 0.01) return;
  const maxIdx = pts.length - 1;
  const startF = Math.max(0, Math.min(1, revealStart)) * maxIdx;
  const endF = Math.max(0, Math.min(1, revealEnd)) * maxIdx;
  const i0 = Math.floor(startF);
  const i1 = Math.min(maxIdx, Math.ceil(endF));
  if (i1 <= i0) return;

  const layers = [
    { mult: 4.8, a: 0.20, col: haloColor },
    { mult: 2.45, a: 0.54, col: outerColor },
    { mult: 1.25, a: 0.88, col: midColor },
    { mult: 0.52, a: 1.0, col: coreColor },
  ];

  // 4 longitudinal taper bands: wider energized upper trunk -> crisp tapered ground tip
  const bandCount = 4;
  const span = Math.max(1, i1 - i0);
  for (const layer of layers) {
    ctx.strokeStyle = layer.col;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * layer.a));
    for (let b = 0; b < bandCount; b++) {
      const b0 = i0 + Math.floor((b / bandCount) * span);
      const b1 = Math.min(i1, i0 + Math.ceil(((b + 1) / bandCount) * span));
      if (b1 <= b0) continue;
      const tMid = (b0 + b1) * 0.5 / maxIdx;
      const taper = 1.26 - tMid * 0.58 + (tMid > 0.85 ? 0.22 : 0);
      ctx.lineWidth = Math.max(0.75, baseWidth * layer.mult * taper);
      ctx.beginPath();
      ctx.moveTo(pts[b0].x, pts[b0].y);
      for (let k = b0 + 1; k <= b1; k++) {
        ctx.lineTo(pts[k].x, pts[k].y);
      }
      ctx.stroke();
    }
  }
}

/**
 * v8.48.2: Hit 3 Floor Thunder Crackle & Electrified Ground Pool strictly IN FRONT of Hero Kai.
 */
function renderCombo3FloorThunder(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  fwdSign: number,
  eFade: number,
  ep: number,
  isPostLand: boolean,
  flickerSeed: number,
  tier: HeroTier
) {
  if (eFade <= 0.01) return;
  const prof = getCombo3ThunderProfile(tier);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1, 0.50);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const poolR = (tier === 3 ? 118 : (tier === 2 ? 92 : 68)) * (0.66 + ep * 0.44);
  const gPool = ctx.createRadialGradient(fwdSign * 14, 0, 3, fwdSign * 14, 0, poolR);
  gPool.addColorStop(0, "rgba(255, 255, 255, 0.90)");
  gPool.addColorStop(0.26, prof.hasBluePlasma ? "rgba(186, 230, 253, 0.68)" : "rgba(254, 240, 138, 0.66)");
  gPool.addColorStop(0.56, prof.hasBluePlasma ? "rgba(56, 189, 248, 0.38)" : prof.groundRimColor);
  gPool.addColorStop(0.80, prof.hasBluePlasma ? "rgba(168, 85, 247, 0.18)" : "rgba(217, 119, 6, 0.14)");
  gPool.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.globalAlpha = eFade;
  ctx.fillStyle = gPool;
  ctx.beginPath();
  ctx.arc(fwdSign * 14, 0, poolR, 0, Math.PI * 2);
  ctx.fill();

  // Concentric electrified shock rings
  const ringR1 = (tier === 3 ? 52 : (tier === 2 ? 42 : 30)) + ep * (tier === 3 ? 72 : 48);
  ctx.globalAlpha = eFade * 0.85;
  ctx.strokeStyle = prof.outerColor;
  ctx.lineWidth = tier === 3 ? 4.4 : (tier === 2 ? 3.2 : 2.1);
  ctx.beginPath();
  ctx.arc(fwdSign * 10, 0, ringR1, 0, Math.PI * 2);
  ctx.stroke();

  if (tier >= 2) {
    ctx.globalAlpha = eFade * 0.72;
    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = tier === 3 ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.arc(fwdSign * 10, 0, ringR1 * 0.68, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radiating floor crackle arcs (strictly clamped on Hero Kai's side for 0% overlap)
  const arcCount = tier === 3 ? 14 : (tier === 2 ? 10 : 7);
  for (let ai = 0; ai < arcCount; ai++) {
    const baseAng = (ai / arcCount) * Math.PI * 2 + (flickerSeed % 5) * 0.22;
    const towardKai = Math.cos(baseAng) * fwdSign < -0.15;
    const rawLen = (tier === 3 ? 92 : (tier === 2 ? 72 : 52)) * (0.72 + thunderHash01(ai * 13 + flickerSeed * 7) * 0.45) * (isPostLand ? 1.12 : 0.82);
    const maxLen = towardKai ? Math.min(rawLen, 36) : rawLen;
    const pAng = baseAng + Math.PI * 0.5;
    const x0 = fwdSign * 8 + Math.cos(baseAng) * 8;
    const y0 = Math.sin(baseAng) * 8;
    const j1 = (thunderHash01(ai * 19 + flickerSeed * 11) - 0.5) * 24;
    const j2 = (thunderHash01(ai * 23 + flickerSeed * 17) - 0.5) * 28;
    const x1 = fwdSign * 8 + Math.cos(baseAng) * maxLen * 0.36 + Math.cos(pAng) * j1;
    const y1 = Math.sin(baseAng) * maxLen * 0.36 + Math.sin(pAng) * j1;
    const x2 = fwdSign * 8 + Math.cos(baseAng) * maxLen * 0.72 + Math.cos(pAng) * j2;
    const y2 = Math.sin(baseAng) * maxLen * 0.72 + Math.sin(pAng) * j2;
    const x3 = fwdSign * 8 + Math.cos(baseAng) * maxLen;
    const y3 = Math.sin(baseAng) * maxLen;

    const useGold = prof.hasBluePlasma ? (ai % 3 === 0) : true;
    ctx.globalAlpha = eFade * 0.70;
    ctx.strokeStyle = useGold ? (tier === 3 ? "#facc15" : prof.outerColor) : "#38bdf8";
    ctx.lineWidth = tier === 3 ? 4.4 : (tier === 2 ? 3.2 : 2.0);
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
    ctx.stroke();

    ctx.globalAlpha = eFade;
    ctx.strokeStyle = prof.coreColor;
    ctx.lineWidth = tier === 3 ? 1.6 : (tier === 2 ? 1.3 : 0.95);
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  // Hopping floor spark motes
  const moteCount = tier === 3 ? 28 : (tier === 2 ? 18 : 12);
  for (let si = 0; si < moteCount; si++) {
    const sAng = si * 2.39996 + flickerSeed * 0.42;
    const towardKai = Math.cos(sAng) * fwdSign < -0.1;
    const sDist = (14 + thunderHash01(si * 31 + flickerSeed * 13) * (towardKai ? 30 : (tier === 3 ? 96 : 68))) * (isPostLand ? 1.12 : 0.80);
    const sxp = Math.cos(sAng) * sDist + fwdSign * 12;
    const syp = Math.sin(sAng) * sDist;
    const sr = (tier === 3 ? 2.8 : (tier === 2 ? 2.3 : 1.8)) + (si % 3) * 0.9;
    ctx.globalAlpha = eFade * 0.95;
    ctx.fillStyle = prof.hasBluePlasma
      ? (si % 3 === 0 ? "#fde047" : (si % 2 === 0 ? "#7dd3fc" : "#ffffff"))
      : (si % 2 === 0 ? "#fde047" : "#ffffff");
    ctx.beginPath();
    ctx.arc(sxp, syp, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * v8.48.2: Cinema-Grade Hit 3 Sky-to-Ground Grand Thunder Renderer.
 * Matches progressive sky-to-ground strike -> radial starburst climax -> top-down dissipation,
 * with organic fractal trunks, 2-level dendritic capillary forks, sky ionization mist, and exact T1/T2/T3 tiers.
 */
function renderCombo3GrandThunder(
  ctx: CanvasRenderingContext2D,
  strikeX: number,
  strikeY: number,
  fwdSign: number,
  p: number,
  seed: number,
  tier: HeroTier
) {
  if (p < 0.42) return;
  const u = Math.max(0, Math.min(1, (p - 0.42) / 0.58));
  const prof = getCombo3ThunderProfile(tier);

  // 3-Act Strike Lifecycle (descent -> climax -> top-down dissipation)
  let revealStart = 0;
  let revealEnd = 1;
  let alpha = 1;
  let widthDecay = 1;
  if (u < 0.24) {
    const d = u / 0.24;
    revealStart = 0;
    revealEnd = 0.10 + d * 0.90;
    alpha = 0.65 + d * 0.35;
  } else if (u < 0.68) {
    revealStart = 0;
    revealEnd = 1.0;
    alpha = 1.0;
  } else {
    const dp = (u - 0.68) / 0.32;
    revealStart = dp * 0.78;
    revealEnd = 1.0;
    alpha = Math.max(0, 1 - dp * 0.92);
    widthDecay = 1 - dp * 0.52;
  }
  if (alpha <= 0.01) return;

  const skyTopY = strikeY - 470;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // 1. Sky-origin ionization cloud portal & plasma mist flare (top of column)
  if (revealStart < 0.45) {
    const skyFade = alpha * Math.max(0, 1 - revealStart / 0.45);
    const skyX = strikeX + fwdSign * (tier === 3 ? 22 : 10);
    const skyY = strikeY - 335;
    const skyR = (tier === 3 ? 132 : (tier === 2 ? 96 : 64)) * (0.90 + Math.sin(u * Math.PI) * 0.22);
    const skyG = ctx.createRadialGradient(skyX, skyY, 4, skyX, skyY, skyR);
    skyG.addColorStop(0, "rgba(255, 255, 255, 0.94)");
    skyG.addColorStop(0.28, prof.hasBluePlasma ? "rgba(103, 232, 249, 0.66)" : "rgba(254, 240, 138, 0.62)");
    skyG.addColorStop(0.62, prof.hasBluePlasma ? "rgba(37, 99, 235, 0.32)" : "rgba(245, 158, 11, 0.28)");
    skyG.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = skyFade;
    ctx.fillStyle = skyG;
    ctx.beginPath();
    ctx.arc(skyX, skyY, skyR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper to draw 2-level dendritic capillary forks off any bolt trunk
  const drawDendriticForks = (
    pts: Array<{ x: number; y: number }>,
    forkTotal: number,
    wScale: number,
    boltAlpha: number,
    fSeed: number,
    outerCol: string,
    midCol: string,
    coreCol: string
  ) => {
    const maxIdx = pts.length - 1;
    for (let fi = 0; fi < forkTotal; fi++) {
      const tPos = 0.14 + (fi / Math.max(1, forkTotal)) * 0.66;
      if (tPos < revealStart || tPos > revealEnd) continue;
      const idx = Math.max(1, Math.min(maxIdx - 2, Math.floor(tPos * maxIdx)));
      const origin = pts[idx];
      if (!origin) continue;
      // Bias branches forward (away from Hero Kai) so 0% overlaps Kai
      const preferFwd = thunderHash01(fSeed * 17 + fi * 11) > 0.28;
      const dirX = preferFwd ? fwdSign : -fwdSign * 0.42;
      const segLen = (tier === 3 ? 28 : (tier === 2 ? 22 : 16)) * (0.75 + thunderHash01(fSeed * 9 + fi * 23) * 0.55);
      const fPts: Array<{ x: number; y: number }> = [origin];
      let cx = origin.x;
      let cy = origin.y;
      for (let s = 1; s <= 5; s++) {
        const zig = (s % 2 === 0 ? 1 : -1) * (10 + thunderHash01(fSeed * 41 + fi * 13 + s * 7) * 16);
        const drift = (0.42 + s * 0.12) * dirX * segLen * 0.48;
        cx += drift + zig;
        if ((cx - strikeX) * fwdSign < -32) cx = strikeX - fwdSign * 32;
        cy += segLen * (0.44 + thunderHash01(fSeed * 19 + fi * 5 + s * 3) * 0.38);
        fPts.push({ x: cx, y: cy });
      }
      // Outer fork glow
      ctx.globalAlpha = boltAlpha * 0.62;
      ctx.strokeStyle = outerCol;
      ctx.lineWidth = Math.max(1.2, 2.8 * wScale * widthDecay);
      ctx.beginPath();
      fPts.forEach((fp, k) => (k === 0 ? ctx.moveTo(fp.x, fp.y) : ctx.lineTo(fp.x, fp.y)));
      ctx.stroke();

      // Mid + core hairline
      ctx.globalAlpha = boltAlpha * 0.92;
      ctx.strokeStyle = midCol;
      ctx.lineWidth = Math.max(0.75, 1.3 * wScale * widthDecay);
      ctx.beginPath();
      fPts.forEach((fp, k) => (k === 0 ? ctx.moveTo(fp.x, fp.y) : ctx.lineTo(fp.x, fp.y)));
      ctx.stroke();

      ctx.globalAlpha = boltAlpha;
      ctx.strokeStyle = coreCol;
      ctx.lineWidth = Math.max(0.55, 0.7 * wScale * widthDecay);
      ctx.beginPath();
      ctx.moveTo(fPts[0].x, fPts[0].y);
      ctx.lineTo(fPts[1].x, fPts[1].y);
      ctx.lineTo(fPts[2].x, fPts[2].y);
      ctx.stroke();

      // Level-2 fine capillary twig off mid-fork
      if (tier >= 2 && fPts[2]) {
        const twigX = fPts[2].x + dirX * segLen * 0.52;
        const twigY = fPts[2].y + segLen * 0.58;
        ctx.globalAlpha = boltAlpha * 0.58;
        ctx.strokeStyle = midCol;
        ctx.lineWidth = Math.max(0.6, 0.85 * wScale * widthDecay);
        ctx.beginPath();
        ctx.moveTo(fPts[2].x, fPts[2].y);
        ctx.lineTo(twigX, twigY);
        ctx.stroke();
      }
    }
  };

  // 2. Build & render tier-specific organic fractal thunder bolts
  const primaryPts = buildOrganicThunderPath(
    strikeX + fwdSign * 4,
    skyTopY,
    strikeX,
    strikeY,
    tier === 3 ? 42 : (tier === 2 ? 34 : 26),
    seed
  );

  // Primary grand trunk
  strokeTaperedPlasmaBolt(
    ctx,
    primaryPts,
    revealStart,
    revealEnd,
    prof.trunkWidth * widthDecay,
    alpha,
    prof.haloColor,
    prof.outerColor,
    prof.midColor,
    prof.coreColor
  );
  drawDendriticForks(primaryPts, prof.forkCount, prof.trunkWidth / 5.5, alpha * 0.92, seed + 5, prof.outerColor, prof.midColor, prof.coreColor);

  if (tier === 1) {
    // T1: Thin yellow harmonic filament closely tracing the main thin yellow bolt
    const filPts = buildOrganicThunderPath(strikeX + fwdSign * 16, skyTopY + 18, strikeX + fwdSign * 10, strikeY, 22, seed + 7);
    strokeTaperedPlasmaBolt(ctx, filPts, revealStart, revealEnd, 1.55 * widthDecay, alpha * 0.78, "#d97706", "#fbbf24", "#fef08a", "#fffbeb");
  } else if (tier === 2) {
    // T2: Thicker intertwined golden-amber twin bolt + crisp forward yellow arc
    const twinPts = buildOrganicThunderPath(strikeX + fwdSign * 24, skyTopY + 10, strikeX + fwdSign * 18, strikeY, 36, seed + 9);
    strokeTaperedPlasmaBolt(ctx, twinPts, revealStart, revealEnd, 4.1 * widthDecay, alpha * 0.90, "#ea580c", "#f59e0b", "#fde047", "#ffffff");
    drawDendriticForks(twinPts, 4, 0.75, alpha * 0.78, seed + 13, "#f59e0b", "#fde047", "#ffffff");

    const flankPts = buildOrganicThunderPath(strikeX + fwdSign * 48, skyTopY + 24, strikeX + fwdSign * 40, strikeY, 28, seed + 17);
    strokeTaperedPlasmaBolt(ctx, flankPts, revealStart, Math.min(1, revealEnd * 1.04), 2.8 * widthDecay, alpha * 0.80, "#d97706", "#fbbf24", "#fef08a", "#ffffff");
  } else {
    // T3: Grand Blue + White + Yellow Storm!
    // Braided sacred golden-yellow bolt coiling tightly with the massive blue-white trunk
    const goldBraidPts = buildOrganicThunderPath(strikeX + fwdSign * 14, skyTopY + 6, strikeX + fwdSign * 6, strikeY, 46, seed + 11);
    strokeTaperedPlasmaBolt(ctx, goldBraidPts, revealStart, revealEnd, 5.4 * widthDecay, alpha * 0.94, "#d97706", "#facc15", "#fef08a", "#ffffff");
    drawDendriticForks(goldBraidPts, 5, 0.95, alpha * 0.86, seed + 19, "#facc15", "#fef08a", "#ffffff");

    // Forward cobalt-cyan storm bolt
    const blueBolt2 = buildOrganicThunderPath(strikeX + fwdSign * 44, skyTopY + 12, strikeX + fwdSign * 34, strikeY, 38, seed + 23);
    strokeTaperedPlasmaBolt(ctx, blueBolt2, revealStart, revealEnd, 5.2 * widthDecay, alpha * 0.92, "#1d4ed8", "#38bdf8", "#bae6fd", "#ffffff");
    drawDendriticForks(blueBolt2, 5, 0.90, alpha * 0.84, seed + 29, "#38bdf8", "#bae6fd", "#ffffff");

    // Far-forward blue-white crackling storm bolt
    const blueBolt3 = buildOrganicThunderPath(strikeX + fwdSign * 74, skyTopY + 26, strikeX + fwdSign * 60, strikeY, 32, seed + 31);
    strokeTaperedPlasmaBolt(ctx, blueBolt3, revealStart, revealEnd, 3.6 * widthDecay, alpha * 0.84, "#1e40af", "#60a5fa", "#e0f2fe", "#ffffff");

    // Secondary golden-white lightning whip on the outer forward edge
    const goldWhip = buildOrganicThunderPath(strikeX + fwdSign * 56, skyTopY + 20, strikeX + fwdSign * 24, strikeY, 34, seed + 37);
    strokeTaperedPlasmaBolt(ctx, goldWhip, revealStart, revealEnd, 3.1 * widthDecay, alpha * 0.82, "#f59e0b", "#fde047", "#fef9c3", "#ffffff");
  }

  // 3. Electric Ionization Mist / Plasma Dust Particles drifting along the lightning channel
  for (let mi = 0; mi < prof.mistCount; mi++) {
    const tPos = thunderHash01(mi * 17.3 + seed * 3.1);
    if (tPos < revealStart || tPos > revealEnd) continue;
    const idx = Math.min(primaryPts.length - 1, Math.floor(tPos * (primaryPts.length - 1)));
    const anchor = primaryPts[idx];
    if (!anchor) continue;
    const spread = (tier === 3 ? 54 : (tier === 2 ? 36 : 24));
    let ox = (thunderHash01(mi * 29.7 + seed * 7.3) - 0.35) * spread * fwdSign;
    if ((anchor.x + ox - strikeX) * fwdSign < -34) ox = -fwdSign * 20;
    const oy = (thunderHash01(mi * 43.1 + seed * 11.9) - 0.5) * 32;
    const r = (tier === 3 ? 2.4 : 1.7) * (0.45 + thunderHash01(mi * 13.7) * 0.85);
    ctx.globalAlpha = alpha * (0.38 + thunderHash01(mi * 5.9 + seed) * 0.52);
    ctx.fillStyle = prof.hasBluePlasma
      ? (mi % 4 === 0 ? "#fde047" : (mi % 2 === 0 ? "#67e8f9" : "#ffffff"))
      : (mi % 3 === 0 ? "#ffffff" : "#fde047");
    ctx.beginPath();
    ctx.arc(anchor.x + ox, anchor.y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Explosive Ground Impact Starburst Needles & Luminous Plasma Core (on touchdown: u >= 0.22)
  if (revealEnd >= 0.92) {
    const impactFade = u < 0.68 ? Math.min(1, (u - 0.20) / 0.10) : alpha;
    const burstR = (tier === 3 ? 98 : (tier === 2 ? 74 : 52)) * (0.85 + Math.sin(u * Math.PI) * 0.28);

    // Multi-layered elliptical impact glow pool (white core -> cyan/gold mid -> violet/amber rim)
    ctx.save();
    ctx.translate(strikeX + fwdSign * 10, strikeY);
    ctx.scale(1.48, 0.56);
    const impG = ctx.createRadialGradient(0, 0, 2, 0, 0, burstR);
    impG.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    impG.addColorStop(0.26, prof.hasBluePlasma ? "rgba(186, 230, 253, 0.78)" : "rgba(254, 240, 138, 0.76)");
    impG.addColorStop(0.56, prof.hasBluePlasma ? "rgba(56, 189, 248, 0.42)" : "rgba(250, 204, 21, 0.40)");
    impG.addColorStop(0.82, prof.hasBluePlasma ? "rgba(192, 132, 252, 0.22)" : "rgba(245, 158, 11, 0.18)");
    impG.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = impactFade;
    ctx.fillStyle = impG;
    ctx.beginPath();
    ctx.arc(0, 0, burstR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sharp radiating plasma starburst needles shooting upward & outward (like reference frames 4-5)
    for (let ni = 0; ni < prof.needleCount; ni++) {
      const nAng = -Math.PI + (ni / Math.max(1, prof.needleCount - 1)) * Math.PI + ((seed % 3) - 1) * 0.06;
      const towardKai = Math.cos(nAng) * fwdSign < -0.18;
      const rawDist = (tier === 3 ? 88 : (tier === 2 ? 64 : 42)) * (0.65 + thunderHash01(ni * 19 + seed * 13) * 0.75) * (0.80 + u * 0.45);
      const nDist = towardKai ? Math.min(rawDist, 34) : rawDist;
      const ox = strikeX + fwdSign * 8 + Math.cos(nAng) * 8;
      const oy = strikeY - 2;
      const nx1 = ox + Math.cos(nAng) * nDist * 0.48;
      const ny1 = oy + Math.sin(nAng) * nDist * 0.82 - 12;
      const nx2 = ox + Math.cos(nAng) * nDist;
      const ny2 = oy + Math.sin(nAng) * nDist * 1.05 - 8;

      const needleCol = prof.hasBluePlasma
        ? (ni % 3 === 0 ? "#fde047" : (ni % 3 === 1 ? "#38bdf8" : "#c084fc"))
        : (ni % 2 === 0 ? "#fbbf24" : "#fde047");

      ctx.globalAlpha = impactFade * 0.90;
      ctx.strokeStyle = needleCol;
      ctx.lineWidth = tier === 3 ? 3.2 : (tier === 2 ? 2.4 : 1.7);
      ctx.beginPath();
      ctx.moveTo(ox, oy); ctx.lineTo(nx1, ny1); ctx.lineTo(nx2, ny2);
      ctx.stroke();

      ctx.globalAlpha = impactFade;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = tier === 3 ? 1.3 : 0.95;
      ctx.beginPath();
      ctx.moveTo(ox, oy); ctx.lineTo(nx1, ny1); ctx.lineTo(nx2, ny2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderChoreographyUnderlay(
  ctx: CanvasRenderingContext2D,
  k: any,
  time: number,
  IMGS?: Record<string, HTMLImageElement>
) {
  const tier = getHeroTier(k);
  const pal = getTierPalette(tier);

  // Recall Petal-Vortex Ground Seal
  if (k.recallTimer > 0) {
    const pct = Math.max(0, Math.min(1, 1 - k.recallTimer / 3.2));
    ctx.save();
    ctx.translate(k.x, k.y + 10);

    // Glowing elliptical ground vortex
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 62);
    g.addColorStop(0, pal.glow);
    g.addColorStop(0.65, "rgba(253, 224, 71, 0.18)");
    g.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 27, 0, 0, Math.PI * 2);
    ctx.fill();

    // Counter-rotating rune ellipses
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 22, 0, time * 2.8, time * 2.8 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rising skyward light beam in final 45%
    if (pct > 0.50) {
      const bp = (pct - 0.50) / 0.50;
      const bw = 34 * (1 - bp * 0.35);
      const beamG = ctx.createLinearGradient(0, 0, 0, -170);
      beamG.addColorStop(0, `rgba(253, 224, 71, ${0.42 * bp})`);
      beamG.addColorStop(0.55, `rgba(56, 189, 248, ${0.22 * bp})`);
      beamG.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = beamG;
      ctx.fillRect(-bw, -170, bw * 2, 170);
    }
    ctx.restore();
    return;
  }

  const ch: ChoreoState | null = k.choreo || null;
  if (!ch) return;
  const p = Math.max(0, Math.min(1, ch.t / Math.max(0.01, ch.dur)));
  const alpha = Math.sin(p * Math.PI);

  if (ch.kind === "combo1" || ch.kind === "combo2" || ch.kind === "combo3") {
    const impactImg = IMGS?.kaiTier3ImpactVfx;
    ctx.save();
    ctx.translate(k.x, k.y + 10);
    ctx.scale(1, 0.52);
    ctx.globalCompositeOperation = "lighter";
    const runeR = tier === 1 ? 46 : (tier === 2 ? 58 : 72);
    ctx.globalAlpha = alpha * (tier === 1 ? 0.48 : (tier === 2 ? 0.68 : 0.86));
    ctx.strokeStyle = tier === 3 ? "#fde047" : (tier === 2 ? "#fbbf24" : "#f59e0b");
    ctx.lineWidth = tier === 3 ? 3.2 : 2.2;
    ctx.save();
    ctx.rotate(time * 2.2);
    ctx.setLineDash([12, 6]);
    ctx.beginPath(); ctx.arc(0, 0, runeR, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    if (tier >= 2) {
      ctx.save();
      ctx.rotate(-time * 3.1);
      ctx.setLineDash([]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, runeR * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (tier === 3) {
      ctx.save();
      ctx.rotate(time * 2.5);
      ctx.fillStyle = "rgba(253, 224, 71, 0.16)";
      for (let pi = 0; pi < 8; pi++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.ellipse(runeR * 0.48, 0, 18, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // Hit 3 (v8.46.0 / v8.46.4): Electrified Floor Ground Impact + Crackling Floor Electricity Sparks + Earth Cracks
    if (ch.kind === "combo3") {
      const c3Jump = evaluateZJumpArc(p, 76, { touchdownAt: 0.70, gravityExp: 0.76, squashStrength: 0.20 });
      const fwdPt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
      const ix = fwdPt.x;
      const iy = fwdPt.y;

      // v8.48.2: Tier-scaled floor thunder crackle strictly IN FRONT of Kai (T1 thin yellow / T2 thick gold / T3 blue+white+yellow)
      if (p >= 0.48) {
        const ep = Math.min(1, (p - 0.48) / 0.52);
        const isPostLand = p >= 0.60;
        const eFade = isPostLand ? Math.max(0, 1 - (p - 0.68) / 0.32) : Math.min(1, (p - 0.48) / 0.12);
        const flickerSeed = Math.floor(p * 26);
        renderCombo3FloorThunder(ctx, ix, iy, fwdPt.fwdSign, eFade, ep, isPostLand, flickerSeed, tier);
      }

      if (c3Jump.landProgress > 0) {
        const hp = c3Jump.landProgress;
        const hFade = 1 - hp;
        renderLandingImpactFlash(ctx, ix, iy, 88 + tier * 18, hp, tier === 3 ? "#fde047" : "#38bdf8", "#ffffff");
        ctx.save();
        ctx.translate(ix, iy);
        ctx.scale(1, 0.54);
        ctx.strokeStyle = tier === 3 ? "#fde047" : (tier === 2 ? "#7dd3fc" : "#38bdf8");
        ctx.lineWidth = tier === 3 ? 3.5 : 2.4;
        ctx.globalAlpha = hFade * 0.88;
        const rays = tier === 1 ? 6 : (tier === 2 ? 8 : 10);
        for (let ri = 0; ri < rays; ri++) {
          const a = ri * ((Math.PI * 2) / rays) + 0.3;
          const len = (50 + tier * 24) * Math.min(1, hp * 3.0);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a + 0.12) * len * 0.5, Math.sin(a + 0.12) * len * 0.5);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.restore();
        if (impactImg) {
          const smSz = (tier === 3 ? 124 : (tier === 2 ? 96 : 78)) + hp * (tier === 3 ? 136 : 92);
          drawVfxQuad2x2(ctx, impactImg, 1, ix, iy + 2, smSz, smSz, hp * 0.38, hFade * (tier === 3 ? 0.94 : 0.78), "source-over", 0.56);
        }
      }
    }
  } else if (ch.kind === "magic" || ch.kind === "teleport_arrive") {
    ctx.save();
    ctx.translate(k.x, k.y + 10);
    ctx.globalAlpha = alpha * 0.80;
    const rad = ch.kind === "teleport_arrive" ? (26 + p * 54) : (42 + Math.sin(p * Math.PI) * 14);
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rad, rad * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 6-point rotating lotus compass points
    const pts = tier === 3 ? 8 : 6;
    for (let i = 0; i < pts; i++) {
      const a = time * 3.8 + (i * Math.PI * 2) / pts;
      const px = Math.cos(a) * rad * 0.88;
      const py = Math.sin(a) * rad * 0.40;
      ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.secondary;
      ctx.beginPath();
      ctx.arc(px, py, 3.2 + tier * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // v8.46.4: T3 S1 Celestial Thunder floor electricity sparks cleanly IN FRONT of Hero Kai
    if (tier === 3 && ch.kind === "magic" && ch.skillSlot === "s1" && p >= 0.16) {
      const tp = (p - 0.16) / 0.84;
      const tAlpha = tp < 0.2 ? (tp / 0.2) : Math.max(0, 1 - (tp - 0.2) / 0.8);
      const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
      renderT3FloorElectricitySparks(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, tAlpha, tp, tp >= 0.22, Math.floor(p * 28));
    }
    // v8.46.3: Recall-Vortex rising energy column & counter-rotating seal during airborne Ult Sky-Drop
    if (ch.kind === "magic" && ch.skillSlot === "ult") {
      const uJump = evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 });
      // v8.46.4: T3 Ult touchdown floor electricity sparks cleanly IN FRONT of Hero Kai
      if (tier === 3 && uJump.landProgress > 0) {
        const lp = uJump.landProgress;
        const lFade = Math.max(0, 1 - lp);
        const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
        renderT3FloorElectricitySparks(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, lFade, lp, true, Math.floor(p * 30));
      }
      if (p >= 0.10 && p < 0.78) {
        const vp = Math.sin(((p - 0.10) / 0.68) * Math.PI);
        ctx.save();
        ctx.translate(k.x, k.y + 10);
        const bw = (26 + tier * 5) * (0.75 + vp * 0.35);
        const bh = 165 + uJump.z * 0.85;
        const beamG = ctx.createLinearGradient(0, 0, 0, -bh);
        beamG.addColorStop(0, tier === 3 ? `rgba(56, 189, 248, ${0.42 * vp})` : `rgba(253, 224, 71, ${0.42 * vp})`);
        beamG.addColorStop(0.55, `rgba(253, 224, 71, ${0.24 * vp})`);
        beamG.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = beamG;
        for (const [wf, af] of [[1.35, 0.24], [0.85, 0.42], [0.42, 0.62]] as const) {
          ctx.globalAlpha = af;
          ctx.beginPath();
          ctx.moveTo(-bw * wf * 0.72, 0);
          ctx.lineTo(-bw * wf, -bh);
          ctx.lineTo(bw * wf, -bh);
          ctx.lineTo(bw * wf * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";

        ctx.strokeStyle = pal.primary;
        ctx.globalAlpha = 0.72 * vp;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.ellipse(0, 0, 56 + vp * 10, 24 + vp * 4, 0, -time * 5.2, -time * 5.2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (uJump.landProgress > 0) {
        const lp = uJump.landProgress;
        renderLandingImpactFlash(ctx, k.x, k.y + 10, 128 + tier * 18, lp, pal.primary, "#ffffff");
        const impactImg = IMGS?.kaiTier3ImpactVfx;
        if (impactImg) {
          const smSz = 132 + lp * 145;
          drawVfxQuad2x2(ctx, impactImg, 1, k.x, k.y + 12, smSz, smSz, lp * 0.4, (1 - lp) * 0.92, "source-over", 0.56);
          drawVfxQuad2x2(ctx, impactImg, 0, k.x, k.y - 12, 110 + lp * 90, 110 + lp * 90, 0, (1 - lp) * 0.84, "lighter", 1);
        }
      }
    }
  } else if (ch.kind === "ascension") {
    ctx.save();
    ctx.translate(k.x, k.y + 10);
    const beamAlpha = Math.sin(p * Math.PI);
    const beamG = ctx.createLinearGradient(0, 0, 0, -195);
    beamG.addColorStop(0, tier === 3 ? `rgba(56, 189, 248, ${0.52 * beamAlpha})` : `rgba(251, 191, 36, ${0.52 * beamAlpha})`);
    beamG.addColorStop(0.5, `rgba(253, 224, 71, ${0.32 * beamAlpha})`);
    beamG.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = beamG;
    ctx.fillRect(-44 * beamAlpha, -195, 88 * beamAlpha, 195);

    ctx.globalAlpha = beamAlpha * 0.9;
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56 + p * 36, (56 + p * 36) * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draws spiraling petal ribbons, parry deflection hex-shield, and tier flares OVER Hero Kai.
 */
export function renderChoreographyOverlay(
  ctx: CanvasRenderingContext2D,
  k: any,
  time: number,
  IMGS?: Record<string, HTMLImageElement>
) {
  const tier = getHeroTier(k);
  const pal = getTierPalette(tier);

  // Recall Rising Petal Helix
  if (k.recallTimer > 0) {
    const pct = Math.max(0, Math.min(1, 1 - k.recallTimer / 3.2));
    ctx.save();
    ctx.translate(k.x, k.y);
    const petals = 6 + tier * 2;
    for (let i = 0; i < petals; i++) {
      const a = time * (3.2 + pct * 6.5) + (i * Math.PI * 2) / petals;
      const rad = 46 * (1 - pct * 0.42);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad * 0.42 - ((time * 55 + i * 16) % 72) + 12;
      ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.ring;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(px, py, 5.2, 2.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const ch: ChoreoState | null = k.choreo || null;
  if (!ch) return;
  const p = Math.max(0, Math.min(1, ch.t / Math.max(0.01, ch.dur)));
  const fade = Math.sin(p * Math.PI);

  const impactImg = IMGS?.kaiTier3ImpactVfx;
  const slashImg = IMGS?.kaiPaintedSlashes;
  const hasSlashImg = Boolean(slashImg && slashImg.complete && slashImg.naturalWidth > 0);
  if (ch.kind === "combo1" || ch.kind === "combo2") {
    // Hit 1: v8.46.3 outward-rotated fire slash (0% hero block).
    // Hit 2: v8.48.1 pure-code 360° paper-turn wrapping golden-emerald crescent ribbon.
    const isHit1 = ch.kind === "combo1";
    const dir = isHit1 ? 1 : -1;
    const strikeX = k.x + Math.cos(ch.ang) * 76;
    const strikeY = k.y + Math.sin(ch.ang) * 46 - 8;
    if (!isHit1 && p >= 0.12 && p < 0.88) {
      const sp = Math.max(0, Math.min(1, (p - 0.14) / 0.72));
      const hopZ = Math.sin(sp * Math.PI) * 34;
      const spinFade = Math.sin(sp * Math.PI);
      const cy = k.y - hopZ - 14;
      const theta = sp * Math.PI * 2;
      const edgeGlow = Math.abs(Math.sin(theta));
      if (edgeGlow > 0.35) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const hg = ctx.createRadialGradient(k.x, cy, 4, k.x, cy, 62);
        hg.addColorStop(0, "rgba(110, 231, 183, 0.36)");
        hg.addColorStop(0.55, "rgba(253, 224, 71, 0.16)");
        hg.addColorStop(1, "rgba(52, 211, 153, 0)");
        ctx.globalAlpha = spinFade * edgeGlow * 0.85;
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(k.x, cy, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (hasSlashImg) {
        const wSz = (tier === 1 ? 124 : (tier === 2 ? 142 : 158)) * (0.90 + hopZ / 160);
        const wRot = ch.ang + (sp * Math.PI * 1.45 - Math.PI * 0.65) * ch.dir;
        drawVfxQuad2x2(ctx, slashImg, 1, k.x + Math.cos(ch.ang) * 10, cy + 4, wSz, wSz, wRot, spinFade * 0.92, "lighter", 0.72);
        if (tier >= 2) {
          drawVfxQuad2x2(ctx, slashImg, 1, k.x + Math.cos(ch.ang) * 14, cy + 4, wSz * 1.08, wSz * 1.08, wRot - 0.35 * ch.dir, spinFade * 0.45, "lighter", 0.66);
        }
      }
      ctx.save();
      ctx.translate(k.x, cy + 6);
      ctx.scale(1, 0.46);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const arcStart = (sp * Math.PI * 2.2 - 0.9) * ch.dir;
      ctx.globalAlpha = spinFade * 0.82;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 7 + tier * 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 58 + tier * 5, arcStart, arcStart + Math.PI * 1.15);
      ctx.stroke();
      ctx.globalAlpha = spinFade * 0.74;
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 64 + tier * 5, arcStart + 0.3, arcStart + Math.PI * 1.35);
      ctx.stroke();
      ctx.restore();
    } else if (hasSlashImg) {
      const quad = isHit1 ? 0 : 1;
      const baseSz = tier === 1 ? 114 : (tier === 2 ? 138 : 162);
      const sz = baseSz * (0.86 + p * 0.24);
      const fwdDist = isHit1 ? (78 + p * 16) : (64 + p * 16);
      const sx = k.x + Math.cos(ch.ang) * fwdDist;
      const sy = k.y + Math.sin(ch.ang) * 34 + (isHit1 ? (8 - p * 22) : -8);
      const rot = isHit1
        ? (ch.ang - Math.PI * 0.44 - p * 0.24)
        : (ch.ang - Math.PI * 0.10 - p * 0.44);
      drawVfxQuad2x2(ctx, slashImg, quad, sx, sy, sz, sz, rot, fade * 0.96, "source-over", 1);
      if (tier >= 2) {
        drawVfxQuad2x2(ctx, slashImg, quad, sx, sy, sz * 1.09, sz * 1.09, rot + dir * 0.08, fade * (tier === 3 ? 0.64 : 0.40), "lighter", 1);
      }
      if (tier === 3) {
        drawVfxQuad2x2(ctx, slashImg, quad, sx - Math.cos(ch.ang) * 8, sy - 2, sz * 0.92, sz * 0.92, rot - dir * 0.18, fade * 0.48, "lighter", 1);
      }
    } else {
      const layers = tier === 1 ? 1 : (tier === 2 ? 2 : 3);
      for (let l = 0; l < layers; l++) {
        ctx.save();
        ctx.translate(k.x + Math.cos(ch.ang) * 24, k.y - 12);
        ctx.rotate(ch.ang);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = l === 0 ? "#fb923c" : (l === 1 ? "#fde047" : "#ffffff");
        ctx.lineWidth = (11 - l * 2.5) * fade;
        ctx.lineCap = "round";
        ctx.globalAlpha = fade * (0.88 - l * 0.14);
        ctx.beginPath();
        const r = 46 + l * 11 + p * 18;
        ctx.arc(0, 0, r, dir > 0 ? -1.15 : 0.15, dir > 0 ? 0.95 : 2.25, dir < 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (tier === 2 && p >= 0.28 && impactImg) {
      const bp = (p - 0.28) / 0.72;
      const sz = 62 + bp * 44;
      drawVfxQuad2x2(ctx, impactImg, 0, strikeX, strikeY, sz, sz, 0, (1 - bp) * 0.68, "lighter", 1);
    } else if (tier === 3 && p >= 0.22 && impactImg) {
      const bp = (p - 0.22) / 0.78;
      const smSz = 82 + bp * 96;
      const exSz = 92 + Math.sin(bp * Math.PI * 0.85) * 78;
      drawVfxQuad2x2(ctx, impactImg, 1, strikeX, strikeY + 18, smSz, smSz, bp * 0.28, (1 - bp) * 0.88, "source-over", 0.56);
      drawVfxQuad2x2(ctx, impactImg, 0, strikeX, strikeY - 6, exSz, exSz, 0, (1 - bp * 0.82), "lighter", 1);
    }
  } else if (ch.kind === "combo3") {
    // Hit 3: 76px High-Arc 360° Wind Typhoon Spin (follows Kai's Z-height in air, bursts on touchdown)
    const c3Jump = evaluateZJumpArc(p, 76, { touchdownAt: 0.70, gravityExp: 0.76, squashStrength: 0.20 });
    const c3Y = k.y - c3Jump.z;
    if (tier === 1 || !impactImg) {
      if (hasSlashImg) {
        const wSz = 152 + p * 42;
        drawVfxQuad2x2(ctx, slashImg, 2, k.x + Math.cos(ch.ang) * 24, c3Y + 12, wSz, wSz, p * 6.2 * ch.dir, fade * 0.50, "lighter", 0.56);
      } else {
        ctx.save();
        ctx.translate(k.x, k.y - 6);
        ctx.globalAlpha = fade * 0.86;
        const r = 56 + p * 18;
        const startA = p * Math.PI * 4.2 * ch.dir;
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 6.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.44, 0, startA, startA + Math.PI * 1.25);
        ctx.stroke();
        ctx.restore();
      }
    } else if (tier === 2) {
      const vSz = 158 + p * 58;
      drawVfxQuad2x2(ctx, impactImg, 2, k.x + Math.cos(ch.ang) * 26, c3Y + 12, vSz, vSz, p * 6.5 * ch.dir, fade * 0.44, "lighter", 0.52);
      if (hasSlashImg) {
        drawVfxQuad2x2(ctx, slashImg, 2, k.x + Math.cos(ch.ang) * 26, c3Y + 10, 168 + p * 46, 168 + p * 46, p * 7.2 * ch.dir, fade * 0.52, "lighter", 0.56);
      }
    } else {
      const vSz = 192 + p * 82;
      drawVfxQuad2x2(ctx, impactImg, 2, k.x + Math.cos(ch.ang) * 28, c3Y + 14, vSz, vSz, p * 8.2 * ch.dir, fade * 0.48, "lighter", 0.50);
      if (hasSlashImg) {
        const wSz = 196 + p * 58;
        drawVfxQuad2x2(ctx, slashImg, 2, k.x + Math.cos(ch.ang) * 28, c3Y + 10, wSz, wSz, p * 8.4 * ch.dir, fade * 0.52, "lighter", 0.54);
      }
    }
    // v8.48.2: Cinema-Grade Hit 3 Grand Thunder (T1 thin yellow / T2 thick gold / T3 blue+white+yellow) strictly IN FRONT of Kai
    if (p >= 0.42) {
      const seed = Math.floor(p * 24);
      const fwdPt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
      renderCombo3GrandThunder(ctx, fwdPt.x, fwdPt.y, fwdPt.fwdSign, p, seed, tier);
    }
  } else if (ch.kind === "magic") {
    // S1 Celestial Thunder Summoning: Painted Thunder-Plasma Crescent (CUSTOM_23 Q3) + Thunder Pillars!
    if (ch.skillSlot === "s1" && p >= 0.16) {
      const tp = (p - 0.16) / 0.84;
      const tAlpha = tp < 0.2 ? (tp / 0.2) : Math.max(0, 1 - (tp - 0.2) / 0.8);
      const sx = k.x + Math.cos(ch.ang) * 68;
      const sy = k.y + Math.sin(ch.ang) * 42;
      if (hasSlashImg) {
        const cSz = (tier === 1 ? 112 : (tier === 2 ? 142 : 172)) * (0.88 + tp * 0.24);
        const cx = k.x + Math.cos(ch.ang) * 34;
        const cy = k.y + Math.sin(ch.ang) * 20 - 12;
        const cRot = ch.ang - Math.PI * 0.20 - tp * 0.34;
        drawVfxQuad2x2(ctx, slashImg, 3, cx, cy, cSz, cSz, cRot, tAlpha * 0.95, "source-over", 1);
        if (tier >= 2) {
          drawVfxQuad2x2(ctx, slashImg, 3, cx, cy, cSz * 1.12, cSz * 1.12, cRot - 0.10, tAlpha * (tier === 3 ? 0.72 : 0.45), "lighter", 1);
        }
      }
      if (tier === 1 || !impactImg) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#7dd3fc";
        ctx.lineWidth = 4.5 * tAlpha;
        ctx.globalAlpha = tAlpha;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 140);
        ctx.lineTo(sx - 10, sy - 90);
        ctx.lineTo(sx + 10, sy - 46);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        ctx.restore();
      } else if (tier === 2) {
        drawVfxQuad2x2(ctx, impactImg, 1, sx, sy + 6, 75 + tp * 80, 75 + tp * 80, tp * 0.2, (1 - tp) * 0.75, "source-over", 0.56);
        drawVfxQuad2x2(ctx, impactImg, 3, sx, sy - 54, 112, 148, 0, tAlpha * 0.88, "lighter", 1);
      } else {
        // v8.46.4: T3 S1 sky-to-ground lightning storm & floor sparks cleanly IN FRONT of Hero Kai (0% hero overlap)
        const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
        const s1Descend = Math.min(1, tp / 0.20);
        drawVfxQuad2x2(ctx, impactImg, 1, t3Pt.x, t3Pt.y + 6, 92 + tp * 118, 92 + tp * 118, tp * 0.35, (1 - tp) * 0.88, "source-over", 0.56);
        renderT3SkyLightningStorm(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, tAlpha, s1Descend, tp, Math.floor(p * 28), impactImg);
        drawVfxQuad2x2(ctx, impactImg, 0, t3Pt.x, t3Pt.y - 10, 82 + tp * 52, 82 + tp * 52, 0, tAlpha * 0.62, "lighter", 1);
      }
    }
    // Orbiting focus runes + painted Ult VFX bursts (CUSTOM_21 / CUSTOM_23)
    const isUlt = ch.skillSlot === "ult";
    const ultJump = isUlt ? evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 }) : null;
    const ultJumpZ = ultJump ? ultJump.z : 0;
    if (isUlt && ultJump) {
      if (p >= 0.16 && p < 0.78) {
        const apexFade = Math.sin(((p - 0.16) / 0.62) * Math.PI);
        if (hasSlashImg) {
          const wSz = 148 + tier * 24 + apexFade * 28;
          drawVfxQuad2x2(ctx, slashImg, 2, k.x, k.y - ultJumpZ + 6, wSz, wSz, p * 7.5 * ch.dir, apexFade * 0.82, "lighter", 0.54);
        }
        if (impactImg) {
          const vSz = 136 + tier * 26;
          drawVfxQuad2x2(ctx, impactImg, 2, k.x, k.y - ultJumpZ - 2, vSz, vSz, -p * 6.4 * ch.dir, apexFade * 0.72, "lighter", 0.56);
        }
      }
      if (ultJump.landProgress > 0 && impactImg) {
        const lp = ultJump.landProgress;
        const lFade = Math.max(0, 1 - lp);
        if (tier === 3) {
          const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
          renderT3SkyLightningStorm(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, lFade, 1.0, lp, Math.floor(p * 30), impactImg);
          drawVfxQuad2x2(ctx, impactImg, 0, t3Pt.x, t3Pt.y - 10, 118 + lp * 96, 118 + lp * 96, lp * 0.35, lFade * 0.86, "lighter", 1);
        } else {
          drawVfxQuad2x2(ctx, impactImg, 3, k.x, k.y - 68, 134 + tier * 22, 186 + tier * 24, 0, lFade * 0.88, "lighter", 1);
          drawVfxQuad2x2(ctx, impactImg, 0, k.x, k.y - 10, 128 + lp * 112, 128 + lp * 112, lp * 0.35, lFade * 0.90, "lighter", 1);
        }
      }
    }
    ctx.save();
    ctx.translate(k.x, k.y - (isUlt ? 8 + ultJumpZ : 14));
    ctx.globalAlpha = fade * 0.90;
    const orbCount = 3 + tier;
    const rx = isUlt ? 60 : 34;
    const ry = isUlt ? 24 : 15;
    for (let i = 0; i < orbCount; i++) {
      const a = p * Math.PI * (isUlt ? 3 : 4) + (i * Math.PI * 2) / orbCount;
      const ox = Math.cos(a) * rx;
      const oy = Math.sin(a) * ry - (isUlt ? 4 : p * 10);
      ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.secondary;
      ctx.beginPath();
      ctx.arc(ox, oy, 3.8 + tier * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (ch.kind === "parry") {
    // Golden Hexagonal Deflection Ward + Counter Spark Burst
    ctx.save();
    ctx.translate(k.x + ch.dir * 24, k.y - 6);
    ctx.globalAlpha = fade * 0.95;
    const hr = 28 + p * 16;
    ctx.strokeStyle = "#fde047";
    ctx.fillStyle = "rgba(253, 224, 71, 0.22)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + p * 0.9;
      const px = Math.cos(a) * hr;
      const py = Math.sin(a) * hr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4 crisp counter-spark needles
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (hr * 0.45), Math.sin(a) * (hr * 0.45));
      ctx.lineTo(Math.cos(a) * (hr * 1.35), Math.sin(a) * (hr * 1.35));
      ctx.stroke();
    }
    ctx.restore();
  } else if (ch.kind === "ascension") {
    // Twin Helix Orbiting Tier Petals + Celestial Crown Flash
    ctx.save();
    ctx.translate(k.x, k.y - 12);
    ctx.globalAlpha = fade * 0.95;
    const count = tier === 3 ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const a = p * Math.PI * 6 + (i * Math.PI * 2) / count;
      const rad = 28 + Math.sin(p * Math.PI) * 34;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad * 0.48 - p * 26;
      ctx.fillStyle = i % 3 === 0 ? pal.primary : (i % 3 === 1 ? pal.secondary : pal.ring);
      ctx.beginPath();
      ctx.ellipse(px, py, 6.2, 2.8, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Tier-Scaled S1 Projectile Aura Overlay (stacks cleanly on top of Kai's S1 projectile).
 * T1 = crisp jade core, T2 = twin orbiting golden petal-blades, T3 = celestial prismatic tri-ring.
 */
export function renderTieredS1Overlay(
  ctx: CanvasRenderingContext2D,
  p: any,
  time: number
) {
  const tier: HeroTier = (p.heroTier === 3 ? 3 : p.heroTier === 2 ? 2 : 1);
  if (tier <= 1) return;
  const pal = getTierPalette(tier);
  const ang = Math.atan2(p.vy, p.vx);

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);

  // Comet ribbon tail
  const tailLen = tier === 3 ? p.r * 3.8 : p.r * 2.6;
  const grad = ctx.createLinearGradient(0, 0, -tailLen, 0);
  grad.addColorStop(0, tier === 3 ? "rgba(56, 189, 248, 0.55)" : "rgba(251, 191, 36, 0.45)");
  grad.addColorStop(0.5, tier === 3 ? "rgba(244, 114, 182, 0.28)" : "rgba(253, 224, 71, 0.22)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(p.r * 0.4, -p.r * 0.65);
  ctx.lineTo(-tailLen, 0);
  ctx.lineTo(p.r * 0.4, p.r * 0.65);
  ctx.closePath();
  ctx.fill();

  // Orbiting blades/petals
  ctx.rotate(time * (tier === 3 ? 11 : 7.5));
  const blades = tier === 3 ? 4 : 2;
  for (let i = 0; i < blades; i++) {
    ctx.rotate((Math.PI * 2) / blades);
    ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.secondary;
    ctx.beginPath();
    ctx.ellipse(p.r * 1.15, 0, p.r * 0.46, p.r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // T3 Celestial outer halo ring
  if (tier === 3) {
    ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 1.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Tier-Scaled Ult Sanctuary Overlay (elevates T2 & T3 Ult visual drama!).
 */
export function renderTieredUltOverlay(
  ctx: CanvasRenderingContext2D,
  k: any,
  time: number
) {
  const tier = getHeroTier(k);
  if (tier <= 1) return;
  const pal = getTierPalette(tier);

  ctx.save();
  ctx.translate(k.x, k.y);

  // T2 & T3: Counter-rotating inner sacred lotus geometry
  ctx.save();
  ctx.rotate(-time * (tier === 3 ? 1.55 : 1.05));
  ctx.strokeStyle = tier === 3 ? "rgba(56, 189, 248, 0.78)" : "rgba(251, 191, 36, 0.72)";
  ctx.lineWidth = tier === 3 ? 3.2 : 2.4;
  const pts = tier === 3 ? 8 : 6;
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const a = (i * Math.PI * 2) / pts;
    const r = i % 2 === 0 ? 124 : 96;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // T3: Extra Celestial outer starlight ring + 6 prismatic floating petals
  if (tier === 3) {
    ctx.save();
    ctx.rotate(time * 0.65);
    ctx.strokeStyle = "rgba(244, 114, 182, 0.62)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 190, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const px = Math.cos(a) * 190;
      const py = Math.sin(a) * 190;
      ctx.fillStyle = i % 2 === 0 ? pal.secondary : pal.ring;
      ctx.beginPath();
      ctx.ellipse(px, py, 9, 4.2, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
