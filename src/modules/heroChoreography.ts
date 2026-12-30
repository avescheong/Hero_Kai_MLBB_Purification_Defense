/**
 * Hero Kai MLBB Purification Defense — v8.23.0
 * Hero Turning-Pose Choreography & Tier-Scaled Skill VFX Engine
 *
 * Implements 5 dramatic 2.5D turning-pose sequences using the canonical 4x4 sprite sheet
 * (Row 0: Idle, Row 1: Run, Row 2: Combo C0-C3, Row 3: Magic/Recall/Triumph C0-C3)
 * plus T1 (Jade) -> T2 (Golden Lotus) -> T3 (Celestial Sovereign) evolving skill VFX.
 */

import { evaluateZJumpArc, renderLandingImpactFlash } from "./leapPhysics";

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

export function startChoreography(
  k: any,
  kind: ChoreoKind,
  opts?: { dur?: number; ang?: number; skillSlot?: string; fromTier?: HeroTier }
): ChoreoState {
  const defaultDurs: Record<ChoreoKind, number> = {
    combo1: 0.24,
    combo2: 0.30,
    combo3: 0.42,
    magic: 0.38,
    teleport_arrive: 0.48,
    parry: 0.36,
    ascension: 0.88,
  };
  const tier = getHeroTier(k);
  const state: ChoreoState = {
    kind,
    t: 0,
    dur: Math.max(0.12, opts?.dur ?? defaultDurs[kind]),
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
 * Smooth 2.5D horizontal turn helper.
 * Maps phase angle (radians) to a non-collapsing signed scaleX so the sprite
 * visibly turns in 3D space without vanishing to 0px thickness at 90°/270°.
 */
function turnScaleX(theta: number, baseDir: number): number {
  const c = Math.cos(theta);
  const sign = c >= 0 ? 1 : -1;
  const mag = 0.22 + 0.78 * Math.abs(c);
  return sign * mag * (baseDir >= 0 ? 1 : -1);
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
      ghostCount: pct > 0.55 ? 2 : 1,
      ghostSpread: 0.35 + pct * 0.45,
      auraIntensity: 0.4 + pct * 0.9,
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

  // 3. Hit 2: Dedicated 16-Frame Row 1 — Reverse Fire Crescent Sweep
  if (ch.kind === "combo2") {
    const ease = Math.sin(p * Math.PI);
    const col = Math.min(3, Math.floor(p * 4));
    return {
      active: true,
      row: 1,
      col,
      scaleX: d * (1 + ease * 0.08),
      scaleY: 1 - ease * 0.05,
      offsetX: Math.cos(ch.ang) * ease * 18,
      offsetY: Math.sin(ch.ang) * ease * 18 - ease * 5,
      rot: d * (-0.12 + p * 0.24),
      alpha: 1,
      ghostCount: ch.tier >= 2 ? 2 : 1,
      ghostSpread: 0.32,
      auraIntensity: 0.50 + ch.tier * 0.16,
      useAttack16: true,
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
      // v8.36.0: 112px High-Arc Heroic Sky-Drop Ultimate (strictly never Row 3 Col 2!)
      // Phase 1 (0..0.18): Planted windup crouch (Row 3 Col 0)
      // Phase 2 (0.18..0.76): 112px high-arc skyward apex in upright power stance (Row 3 Col 1)
      // Phase 3 (0.76..1.0): Heavy touchdown slam follow-through (Row 2 Col 3 — strictly never Row 3 Col 2!)
      const jump = evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 });
      let row = 3, col = 1, sx = d * jump.scaleX, sy = jump.scaleY, rot = 0;
      if (p < 0.18) {
        const t1 = p / 0.18;
        row = 3; col = 0;
        sx = d * (1 + t1 * 0.06);
        sy = 1 - t1 * 0.06;
        rot = -d * 0.05 * t1;
      } else if (p < 0.76) {
        row = 3; col = 1;
        sx = d * (1.04 + jump.apexRatio * 0.12) * jump.scaleX;
        sy = (1.02 + jump.apexRatio * 0.08) * jump.scaleY;
        rot = -d * 0.08 * jump.apexRatio;
      } else {
        row = 2; col = 3;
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
        zHeight: jump.z,
        shadowScale: jump.shadowScale,
        shadowAlpha: jump.shadowAlpha,
        touchdownLandP: jump.landProgress,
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
      ghostCount: 2,
      ghostSpread: 0.30,
      auraIntensity: 0.65 + ch.tier * 0.12,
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
      ghostCount: 2,
      ghostSpread: 0.36,
      auraIntensity: 1.0 - p * 0.65,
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
    };
  }

  return null;
}

/**
 * Draws ground rings, petal vortexes, and ascension pillars UNDER Hero Kai.
 * Zero ctx.shadowBlur for silky 60fps Canvas performance.
 */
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

    // Hit 3 (v8.36.0): Touchdown-Gated Earth Cracks + Impact Flash + Painted Smoke Ring (strictly p >= 0.70!)
    if (ch.kind === "combo3") {
      const c3Jump = evaluateZJumpArc(p, 76, { touchdownAt: 0.70, gravityExp: 0.76, squashStrength: 0.20 });
      if (c3Jump.landProgress > 0) {
        const hp = c3Jump.landProgress;
        const hFade = 1 - hp;
        const ix = k.x + Math.cos(ch.ang) * 18;
        const iy = k.y + 10;
        renderLandingImpactFlash(ctx, ix, iy, 82 + tier * 16, hp, tier === 3 ? "#fde047" : (tier === 2 ? "#fb923c" : "#34d399"), "#ffffff");
        ctx.save();
        ctx.translate(ix, iy);
        ctx.scale(1, 0.54);
        ctx.strokeStyle = tier === 3 ? "#fde047" : (tier === 2 ? "#fb923c" : "#cbd5e1");
        ctx.lineWidth = tier === 3 ? 3.5 : 2.2;
        ctx.globalAlpha = hFade * 0.88;
        const rays = tier === 1 ? 5 : (tier === 2 ? 7 : 10);
        for (let ri = 0; ri < rays; ri++) {
          const a = ri * ((Math.PI * 2) / rays) + 0.3;
          const len = (48 + tier * 24) * Math.min(1, hp * 3.0);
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
    // v8.36.0: Touchdown-gated Sky-Drop Ultimate Impact Flash + Painted Smoke Burst (strictly p >= 0.76)
    if (ch.kind === "magic" && ch.skillSlot === "ult") {
      const uJump = evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 });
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
    // Hit 1 & 2: Hand-Painted Sacred Fire / Solar Lotus Crescent Slashes (CUSTOM_23) + T2/T3 Painted Explosions!
    const isHit1 = ch.kind === "combo1";
    const dir = isHit1 ? 1 : -1;
    const strikeX = k.x + Math.cos(ch.ang) * 44;
    const strikeY = k.y + Math.sin(ch.ang) * 28 - 10;
    if (hasSlashImg) {
      const quad = isHit1 ? 0 : 1;
      const baseSz = tier === 1 ? 114 : (tier === 2 ? 142 : 170);
      const sz = baseSz * (0.86 + p * 0.28);
      const sx = k.x + Math.cos(ch.ang) * (24 + p * 12);
      const sy = k.y + Math.sin(ch.ang) * 16 - 10;
      const rot = isHit1
        ? (ch.ang - Math.PI * 0.90 + p * 0.44)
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
        const wSz = 126 + p * 36;
        drawVfxQuad2x2(ctx, slashImg, 2, k.x, c3Y - 6, wSz, wSz, p * 6.2 * ch.dir, fade * 0.92, "source-over", 0.62);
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
      const vSz = 128 + p * 54;
      drawVfxQuad2x2(ctx, impactImg, 2, k.x, c3Y - 4, vSz, vSz, p * 6.5 * ch.dir, fade * 0.75, "lighter", 0.56);
      if (hasSlashImg) {
        drawVfxQuad2x2(ctx, slashImg, 2, k.x, c3Y - 8, 144 + p * 44, 144 + p * 44, p * 7.2 * ch.dir, fade * 0.90, "source-over", 0.60);
      }
    } else {
      const vSz = 165 + p * 78;
      drawVfxQuad2x2(ctx, impactImg, 2, k.x, c3Y, vSz, vSz, p * 8.2 * ch.dir, fade * 0.95, "lighter", 0.54);
      drawVfxQuad2x2(ctx, impactImg, 2, k.x, c3Y - 22, vSz * 0.78, vSz * 0.78, -p * 6.0 * ch.dir, fade * 0.76, "lighter", 0.48);
      if (hasSlashImg) {
        const wSz = 168 + p * 56;
        drawVfxQuad2x2(ctx, slashImg, 2, k.x, c3Y - 8, wSz, wSz, p * 8.4 * ch.dir, fade * 0.94, "source-over", 0.60);
        drawVfxQuad2x2(ctx, slashImg, 2, k.x, c3Y - 16, wSz * 0.92, wSz * 0.92, p * 8.4 * ch.dir + Math.PI, fade * 0.74, "lighter", 0.56);
      }
    }
    if (c3Jump.landProgress > 0 && impactImg) {
      const bp = c3Jump.landProgress;
      drawVfxQuad2x2(ctx, impactImg, 0, k.x + Math.cos(ch.ang) * 18, k.y - 6, 86 + bp * 74, 86 + bp * 74, 0, (1 - bp) * 0.85, "lighter", 1);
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
        drawVfxQuad2x2(ctx, impactImg, 1, sx, sy + 8, 96 + tp * 126, 96 + tp * 126, tp * 0.35, (1 - tp) * 0.94, "source-over", 0.56);
        drawVfxQuad2x2(ctx, impactImg, 3, sx, sy - 64, 152, 198, 0, tAlpha, "lighter", 1);
        drawVfxQuad2x2(ctx, impactImg, 3, sx - 36, sy - 46, 84, 112, -0.14, tAlpha * 0.68, "lighter", 1);
        drawVfxQuad2x2(ctx, impactImg, 3, sx + 36, sy - 46, 84, 112, 0.14, tAlpha * 0.68, "lighter", 1);
        drawVfxQuad2x2(ctx, impactImg, 0, sx, sy - 12, 86 + tp * 56, 86 + tp * 56, 0, tAlpha * 0.65, "lighter", 1);
      }
    }
    // Orbiting focus runes — for Ultimate, orbit wide at r=60px outside Kai's silhouette so hero stays 100% unobstructed
    const isUlt = ch.skillSlot === "ult";
    const ultJumpZ = isUlt ? evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 }).z : 0;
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
