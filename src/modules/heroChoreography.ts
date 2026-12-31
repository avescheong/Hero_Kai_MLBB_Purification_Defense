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
      // v8.44.0: 16-Frame Attack16 112px High-Arc Heroic Sky-Drop Ultimate (walk-sheet fallback still bans Row 3 Col 2!)
      // Phase 1 (0..0.18): Attack16 Row 3 Col 0 -> Col 1 (channel windup & launch)
      // Phase 2 (0.18..0.76): 112px skyward apex cycling Attack16 Row 3 Col 1 -> Col 2 -> Col 3 -> Row 2 Col 1
      // Phase 3 (0.76..1.0): Heavy touchdown slam Attack16 Row 2 Col 2 -> Row 2 Col 3
      const jump = evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 });
      let row = 3, col = 1, sx = d * jump.scaleX, sy = jump.scaleY, rot = 0;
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
  impactImg?: HTMLImageElement | null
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

  // 5 dramatic descending sky bolts — all strictly in front of Hero Kai (0% hero overlap)
  drawSkyBolt(0, 0, 1.18, lAlpha, seed, false);
  drawSkyBolt(fwdSign * 30, fwdSign * 28, 0.86, lAlpha * 0.90, seed + 3, true);
  drawSkyBolt(fwdSign * 62, fwdSign * 56, 0.72, lAlpha * 0.84, seed + 7, false);
  drawSkyBolt(-fwdSign * 20, -fwdSign * 22, 0.74, lAlpha * 0.84, seed + 11, false);
  drawSkyBolt(fwdSign * 48, fwdSign * 14, 0.64, lAlpha * 0.78, seed + 17, true);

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
      const t3Pt = tier === 3 ? computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir) : null;
      const ix = t3Pt ? t3Pt.x : (k.x + Math.cos(ch.ang) * 78);
      const iy = t3Pt ? t3Pt.y : (k.y + Math.sin(ch.ang) * 44 + 8);

      // Ground electric charge & crackling floor sparks (builds at p>=0.52, erupts at touchdown 0.70..1.0)
      if (p >= 0.52) {
        const ep = Math.min(1, (p - 0.52) / 0.48);
        const isPostLand = p >= 0.66;
        const eFade = isPostLand ? Math.max(0, 1 - (p - 0.66) / 0.34) : (p - 0.52) / 0.14;
        const flickerSeed = Math.floor(p * 26);
        if (tier === 3 && t3Pt) {
          renderT3FloorElectricitySparks(ctx, ix, iy, t3Pt.fwdSign, eFade, ep, isPostLand, flickerSeed);
        } else {
        ctx.save();
        ctx.translate(ix, iy);
        ctx.scale(1, 0.50);
        ctx.globalCompositeOperation = "lighter";

        // Electrified ground aura ring
        const eRad = (isPostLand ? 58 + (p - 0.66) * 145 : 30 + ep * 42) + tier * 10;
        ctx.globalAlpha = eFade * 0.52;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 6 + tier * 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, eRad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = eFade * 0.85;
        ctx.strokeStyle = "#e0f2fe";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, eRad * 0.86, 0, Math.PI * 2);
        ctx.stroke();

        // Crackling branching floor electricity arcs skittering outward across the ground
        const arcCount = tier === 3 ? 10 : (tier === 2 ? 8 : 6);
        for (let ai = 0; ai < arcCount; ai++) {
          const baseAng = (ai * Math.PI * 2) / arcCount + ((flickerSeed * 0.37 + ai * 1.13) % 0.45);
          const maxLen = (isPostLand ? 56 + tier * 18 : 34 + tier * 8) * (0.72 + ((ai * 17 + flickerSeed * 13) % 5) * 0.11);
          const midA1 = baseAng + (((ai + flickerSeed) % 2 === 0 ? 1 : -1) * 0.24);
          const midA2 = baseAng + (((ai + flickerSeed) % 2 === 0 ? -1 : 1) * 0.20);
          const x1 = Math.cos(midA1) * maxLen * 0.36;
          const y1 = Math.sin(midA1) * maxLen * 0.36;
          const x2 = Math.cos(midA2) * maxLen * 0.72;
          const y2 = Math.sin(midA2) * maxLen * 0.72;
          const x3 = Math.cos(baseAng) * maxLen;
          const y3 = Math.sin(baseAng) * maxLen;

          // Contrast-backed electric floor arc (crisp even over bright sunlit marble)
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = eFade * 0.72;
          ctx.strokeStyle = ai % 3 === 0 ? "#b45309" : "#0369a1";
          ctx.lineWidth = 6.2 + tier * 0.7;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(Math.cos(baseAng) * 8, Math.sin(baseAng) * 8);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.stroke();

          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = eFade * 0.88;
          ctx.strokeStyle = ai % 3 === 0 ? "#fde047" : "#38bdf8";
          ctx.lineWidth = 3.6 + tier * 0.5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(baseAng) * 8, Math.sin(baseAng) * 8);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.stroke();

          ctx.globalAlpha = eFade * 0.96;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(baseAng) * 8, Math.sin(baseAng) * 8);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.stroke();

          // Tiny fork off segment 2
          const fAng = baseAng + ((ai % 2 === 0 ? 1 : -1) * 0.58);
          ctx.globalAlpha = eFade * 0.75;
          ctx.strokeStyle = "#7dd3fc";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 + Math.cos(fAng) * maxLen * 0.28, y2 + Math.sin(fAng) * maxLen * 0.28);
          ctx.stroke();
        }

        // Hopping floor electricity spark motes
        const sparkCount = tier === 3 ? 14 : (tier === 2 ? 11 : 8);
        for (let si = 0; si < sparkCount; si++) {
          const sAng = (si * 2.39996) + flickerSeed * 0.42;
          const sDist = (18 + ((si * 29 + flickerSeed * 19) % 70)) * (isPostLand ? 1.15 : 0.75);
          const sxp = Math.cos(sAng) * sDist;
          const syp = Math.sin(sAng) * sDist;
          const sr = 2.4 + ((si + flickerSeed) % 3) * 1.1;
          ctx.globalAlpha = eFade * 0.95;
          ctx.fillStyle = si % 3 === 0 ? "#fde047" : (si % 2 === 0 ? "#7dd3fc" : "#ffffff");
          ctx.beginPath();
          ctx.arc(sxp, syp, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        }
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
    // Hit 1 & 2: Hand-Painted Sacred Fire / Solar Lotus Crescent Slashes (CUSTOM_23) + T2/T3 Painted Explosions!
    const isHit1 = ch.kind === "combo1";
    const dir = isHit1 ? 1 : -1;
    const strikeX = k.x + Math.cos(ch.ang) * 76;
    const strikeY = k.y + Math.sin(ch.ang) * 46 - 8;
    if (hasSlashImg) {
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
    // v8.46.0 / v8.46.4: Sky-to-Ground Lightning Bolt Strike on Kai's Normal Last Attack (T3 upgraded to 5-bolt storm strictly in front of Kai)
    if (p >= 0.44) {
      const lp = Math.min(1, (p - 0.44) / 0.56);
      // Fast dramatic descent (0.44..0.62) -> bright impact hold (0.62..0.82) -> crisp fade (0.82..1.0)
      const descendFrac = Math.min(1, (p - 0.44) / 0.16);
      const lAlpha = p < 0.56
        ? (p - 0.44) / 0.12
        : (p < 0.78 ? 1.0 : Math.max(0, 1 - (p - 0.78) / 0.22));
      const seed = Math.floor(p * 24);
      if (tier === 3) {
        const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
        renderT3SkyLightningStorm(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, lAlpha, descendFrac, lp, seed, impactImg);
      } else {
      const strikeX = k.x + Math.cos(ch.ang) * 78;
      const strikeY = k.y + Math.sin(ch.ang) * 44 + 6;
      const skyTopY = strikeY - (340 + tier * 28);
      const boltBottomY = skyTopY + (strikeY - skyTopY) * descendFrac;

      // 1. Painted Sky-to-Ground Lightning Pillar (CUSTOM_21 Q3) across ALL tiers
      if (impactImg && p >= 0.52) {
        const pW = tier === 2 ? 136 : 112;
        const pH = tier === 2 ? 248 : 216;
        drawVfxQuad2x2(ctx, impactImg, 3, strikeX, strikeY - pH * 0.42, pW, pH, 0, lAlpha * 0.88, "lighter", 1);
        if (tier >= 2) {
          drawVfxQuad2x2(ctx, impactImg, 3, strikeX - 30, strikeY - pH * 0.36, pW * 0.56, pH * 0.82, -0.11, lAlpha * 0.58, "lighter", 1);
          drawVfxQuad2x2(ctx, impactImg, 3, strikeX + 30, strikeY - pH * 0.36, pW * 0.56, pH * 0.82, 0.11, lAlpha * 0.58, "lighter", 1);
        }
      }

      // 2. Crisp Multi-Segment Jagged Sky-to-Ground Lightning Bolts + Sky Flash + Forked Branches (zero shadowBlur!)
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Soft radial sky-crack flare high in the sky (no hard oval disc)
      const skyR = (42 + tier * 10) * (0.85 + Math.sin(lp * Math.PI) * 0.25);
      const skyGrad = ctx.createRadialGradient(strikeX, skyTopY + 16, 2, strikeX, skyTopY + 16, skyR);
      skyGrad.addColorStop(0, "rgba(224, 242, 254, 0.85)");
      skyGrad.addColorStop(0.45, "rgba(56, 189, 248, 0.38)");
      skyGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.globalAlpha = lAlpha;
      ctx.fillStyle = skyGrad;
      ctx.beginPath();
      ctx.arc(strikeX, skyTopY + 16, skyR, 0, Math.PI * 2);
      ctx.fill();

      const drawSkyBolt = (ox: number, widthScale: number, boltAlpha: number, boltSeed: number) => {
        const segs = 7;
        const pts: Array<{ x: number; y: number }> = [];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const by = skyTopY + (boltBottomY - skyTopY) * t;
          const jitterAmp = (i === 0 || i === segs) ? 0 : (18 + tier * 3) * Math.sin(t * Math.PI);
          const jDir = ((i * 7 + boltSeed * 11) % 2 === 0) ? 1 : -1;
          const jMag = 0.45 + (((i * 13 + boltSeed * 5) % 10) / 10) * 0.55;
          pts.push({ x: strikeX + ox + jDir * jitterAmp * jMag, y: by });
        }
        // Outer cyan-blue plasma aura
        ctx.globalAlpha = boltAlpha * 0.52;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = (9.5 + tier * 1.5) * widthScale;
        ctx.beginPath();
        pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();

        // Mid sky-electric glow
        ctx.globalAlpha = boltAlpha * 0.88;
        ctx.strokeStyle = "#bae6fd";
        ctx.lineWidth = (4.6 + tier * 0.6) * widthScale;
        ctx.beginPath();
        pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();

        // Pure white hot core
        ctx.globalAlpha = boltAlpha;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.2 * widthScale;
        ctx.beginPath();
        pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();

        // Forked side branches crackling off the sky trunk
        for (let b = 2; b <= 5; b += 2) {
          const origin = pts[b];
          if (!origin) continue;
          const dirB = ((b + boltSeed) % 2 === 0) ? 1 : -1;
          const bx1 = origin.x + dirB * (20 + tier * 5);
          const by1 = origin.y + 24;
          const bx2 = bx1 + dirB * (16 + tier * 4);
          const by2 = by1 + 26;
          ctx.globalAlpha = boltAlpha * 0.72;
          ctx.strokeStyle = "#7dd3fc";
          ctx.lineWidth = 2.6 * widthScale;
          ctx.beginPath();
          ctx.moveTo(origin.x, origin.y);
          ctx.lineTo(bx1, by1);
          ctx.lineTo(bx2, by2);
          ctx.stroke();

          ctx.globalAlpha = boltAlpha * 0.92;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.1 * widthScale;
          ctx.beginPath();
          ctx.moveTo(origin.x, origin.y);
          ctx.lineTo(bx1, by1);
          ctx.lineTo(bx2, by2);
          ctx.stroke();
        }
      };

      // Primary sky bolt
      drawSkyBolt(0, 1.0, lAlpha, seed);
      // Secondary flanking sky bolt(s)
      drawSkyBolt(ch.dir * 26, 0.62, lAlpha * 0.78, seed + 3);
      if (tier >= 2) {
        drawSkyBolt(-ch.dir * 28, 0.58, lAlpha * 0.72, seed + 7);
      }

      // Ground strike radial electric glow + upward-hopping floor sparks (keeps Kai & sparks crisp!)
      if (descendFrac >= 0.92) {
        const gFlashR = (44 + tier * 10) * lAlpha;
        ctx.save();
        ctx.translate(strikeX, strikeY);
        ctx.scale(1.35, 0.58);
        const gGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, gFlashR);
        gGrad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
        gGrad.addColorStop(0.35, "rgba(125, 211, 252, 0.42)");
        gGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.globalAlpha = lAlpha;
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(0, 0, gFlashR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Crisp electric spark needles leaping off the floor
        const needleCount = tier === 2 ? 8 : 6;
        for (let ni = 0; ni < needleCount; ni++) {
          const nAng = -Math.PI + (ni / Math.max(1, needleCount - 1)) * Math.PI + ((seed % 3) - 1) * 0.08;
          const nDist = (26 + ((ni * 19 + seed * 11) % 34)) * (0.65 + lp * 0.55);
          const nx1 = strikeX + Math.cos(nAng) * nDist * 0.48;
          const ny1 = strikeY + Math.sin(nAng) * nDist * 0.38 - 6;
          const nx2 = strikeX + Math.cos(nAng) * nDist;
          const ny2 = strikeY + Math.sin(nAng) * nDist * 0.52 - 4;
          ctx.globalAlpha = lAlpha * 0.92;
          ctx.strokeStyle = ni % 2 === 0 ? "#fde047" : "#7dd3fc";
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(strikeX + Math.cos(nAng) * 10, strikeY);
          ctx.lineTo(nx1, ny1);
          ctx.lineTo(nx2, ny2);
          ctx.stroke();
        }
      }
      ctx.restore();
      }
    }

    if (c3Jump.landProgress > 0 && impactImg) {
      const bp = c3Jump.landProgress;
      const burstPt = tier === 3 ? computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir) : null;
      const bx = burstPt ? burstPt.x : (k.x + Math.cos(ch.ang) * 44);
      const by = burstPt ? (burstPt.y - 6) : (k.y + Math.sin(ch.ang) * 24);
      drawVfxQuad2x2(ctx, impactImg, 0, bx, by, 90 + bp * 78, 90 + bp * 78, 0, (1 - bp) * 0.85, "lighter", 1);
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
