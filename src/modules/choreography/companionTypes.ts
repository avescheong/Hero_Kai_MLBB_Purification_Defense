/**
 * v8.49.0 — Companion Action Choreography & Cinema-Grade T1->T2->T3 VFX Engine
 *
 * Scaffolds expressive, role-distinct procedural motion, anticipation/recoil,
 * afterimage ghosts, and cinema-grade T1->T2->T3 directional/forward VFX
 * (strictly 0% sprite overlap) on top of the existing 16-frame Companion
 * sprite sheets (Sage Lin, Ironwood Guardian, Sunpetal Archer).
 */

import type { ZJumpEval } from "../leapPhysics";
import { thinEdgeTurnScaleX } from "../turnSmoothing";

export type CompanionRole = "support" | "tank" | "marksman" | string;
export type CompanionVisualTier = 1 | 2 | 3;

export type CompanionFlourishKind =
  | "none"
  | "sage_cast"
  | "sage_atk"
  | "sage_atk2"
  | "sage_atk3"
  | "sage_ult"
  | "ironwood_bash"
  | "ironwood_bash2"
  | "ironwood_bash3"
  | "ironwood_slam"
  | "ironwood_ult"
  | "sunpetal_release"
  | "sunpetal_release2"
  | "sunpetal_release3"
  | "sunpetal_volley"
  | "sunpetal_ult";

export interface CompanionMotionPose {
  offsetX: number;
  offsetY: number;
  rot: number;
  scaleX: number;
  scaleY: number;
  ghostCount: number;
  ghostTint: string;
  ghostSpreadX: number;
  ghostSpreadY: number;
  flourishKind: CompanionFlourishKind;
  flourishProg: number;
  spinTheta?: number;
  spinDir?: number;
  zHeight?: number;
  shadowScale?: number;
  shadowAlpha?: number;
}

export interface CompanionMotionInput {
  role: CompanionRole;
  facing: number;
  moving: boolean;
  moveRatio: number;
  strideLift: number;
  animT: number;
  smoothRot: number;
  attackAnimT: number;
  attackDur?: number;
  atkRow?: number;
  castAnimT: number;
  castDur?: number;
  ultAnimT: number;
  ultProg: number;
  hitAnimT: number;
  allyJump: ZJumpEval | null;
}

export interface CompanionForwardFxPoint {
  x: number;
  y: number;
  clearanceX: number;
}

/**
 * Maps game partnerUpgradeTier (0/1 = T1, 2/3 = T2, 4+ = T3) to visual tier 1 | 2 | 3.
 */
export function resolveCompanionVisualTier(tier: number): CompanionVisualTier {
  if (!Number.isFinite(tier)) return 1;
  return tier >= 4 ? 3 : (tier >= 2 ? 2 : 1);
}

export interface CompanionRoleTimingSpec {
  atkDurs: readonly [number, number, number];
  castDur: number;
  ultDur: number;
  touchdownAt: number;
  peakZ: number;
}

export interface CompanionActionTimings {
  atkDur: number;
  atkDurs: readonly [number, number, number];
  castDur: number;
  ultDur: number;
  touchdownAt: number;
  peakZ: number;
}

export const COMPANION_DOJO_TIMINGS: Readonly<Record<"support" | "tank" | "marksman", CompanionRoleTimingSpec>> = {
  support:  { atkDurs: [0.36, 0.44, 0.66], castDur: 0.42, ultDur: 1.45, touchdownAt: 0.72, peakZ: 72 },
  tank:     { atkDurs: [0.36, 0.44, 0.62], castDur: 0.44, ultDur: 1.55, touchdownAt: 0.70, peakZ: 105 },
  marksman: { atkDurs: [0.44, 0.34, 0.72], castDur: 0.44, ultDur: 1.50, touchdownAt: 0.72, peakZ: 78 },
};

export function heroKeyToCompanionRole(heroKey: string | undefined | null): "support" | "tank" | "marksman" | null {
  if (heroKey === "sage") return "support";
  if (heroKey === "ironwood") return "tank";
  if (heroKey === "sunpetal") return "marksman";
  return null;
}

export function getCompanionActionTimings(role: CompanionRole, atkRow = 0): CompanionActionTimings {
  const key: "support" | "tank" | "marksman" =
    role === "tank" ? "tank" : (role === "marksman" ? "marksman" : "support");
  const spec = COMPANION_DOJO_TIMINGS[key];
  const beat = ((Math.floor(Number.isFinite(atkRow) ? atkRow : 0) % 3) + 3) % 3;
  return {
    atkDur: spec.atkDurs[beat],
    atkDurs: spec.atkDurs,
    castDur: spec.castDur,
    ultDur: spec.ultDur,
    touchdownAt: spec.touchdownAt,
    peakZ: spec.peakZ,
  };
}

/**
 * Computes the strict forward VFX anchor in front of a companion so heavy ground
 * mandalas, quake pillars, and starburst rain maintain 0% overlap with the sprite.
 */
export function computeCompanionForwardFxPoint(
  baseX: number,
  baseY: number,
  facing: number,
  kind: CompanionFlourishKind
): CompanionForwardFxPoint {
  const dir = facing < 0 ? -1 : 1;
  let clearanceX = 56;
  let yOff = -8;
  if (kind === "sage_ult" || kind === "ironwood_ult" || kind === "sunpetal_ult") {
    clearanceX = 116;
    yOff = 10;
  } else if (kind === "sunpetal_release3") {
    clearanceX = 118;
    yOff = 10;
  } else if (kind === "sage_atk3" || kind === "ironwood_bash3") {
    clearanceX = 114;
    yOff = 10;
  } else if (kind === "sage_cast" || kind === "ironwood_slam" || kind === "sunpetal_volley") {
    clearanceX = 96;
    yOff = 10;
  } else if (kind === "sage_atk" || kind === "sage_atk2" || kind === "ironwood_bash2" || kind === "sunpetal_release" || kind === "sunpetal_release2") {
    clearanceX = 64;
    yOff = -8;
  } else if (kind === "ironwood_bash") {
    clearanceX = 68;
    yOff = -6;
  }
  return {
    x: baseX + dir * clearanceX,
    y: baseY + yOff,
    clearanceX,
  };
}

/**
 * Evaluates role-tailored kinetic offsets, squash/stretch, tilt, afterimage count,
 * and action flourish progress for an Allied Companion.
 */
export function evaluateCompanionMotion(inp: CompanionMotionInput): CompanionMotionPose {
  const dir = inp.facing < 0 ? -1 : 1;
  const role = inp.role || "support";
  const isTank = role === "tank";
  const isMarksman = role === "marksman";
  const isSupport = !isTank && !isMarksman;

  // Base locomotion & idle breathing
  const bob = inp.moving
    ? (-0.6 - inp.strideLift * 2.0 * inp.moveRatio)
    : Math.sin(inp.animT * 3.4) * 1.8;

  let offsetX = 0;
  let offsetY = bob;
  let rot = inp.smoothRot;
  let scaleX = 1 + (inp.moving ? -inp.strideLift * 0.022 * inp.moveRatio : Math.sin(inp.animT * 3.4) * 0.018);
  let scaleY = 1 + (inp.moving ? inp.strideLift * 0.024 * inp.moveRatio : -Math.sin(inp.animT * 3.4) * 0.018);
  let ghostCount = 0;
  let ghostTint = isTank ? "#f59e0b" : (isMarksman ? "#fb7185" : "#2dd4bf");
  let ghostSpreadX = -dir * 9;
  let ghostSpreadY = 0;
  let flourishKind: CompanionFlourishKind = "none";
  let flourishProg = 0;
  let spinTheta: number | undefined;
  let spinDir: number | undefined;
  let zHeight: number | undefined;
  let shadowScale: number | undefined;
  let shadowAlpha: number | undefined;

  // 1. Ultimate High-Arc Leap Choreography (highest priority)
  if (inp.ultAnimT > 0) {
    flourishProg = Math.max(0, Math.min(1, inp.ultProg || 0));
    flourishKind = isTank ? "ironwood_ult" : (isMarksman ? "sunpetal_ult" : "sage_ult");
    if (inp.allyJump) {
      offsetY = -inp.allyJump.z;
      scaleX *= inp.allyJump.scaleX;
      scaleY *= inp.allyJump.scaleY;
      if (isMarksman && inp.allyJump.airborne) {
        const theta = (inp.ultProg / 0.74) * Math.PI * 2;
        spinTheta = theta;
        spinDir = dir;
        scaleX *= Math.abs(thinEdgeTurnScaleX(theta, dir));
        rot = theta * dir;
        ghostCount = 3;
        ghostSpreadX = -dir * 10;
        ghostSpreadY = 8;
      } else if (isTank) {
        // Ironwood Bastion Leap-Slam: dramatic windup tilt -> heavy downward brace on slam
        rot = inp.allyJump.airborne
          ? dir * (-0.14 + inp.ultProg * 0.42)
          : dir * 0.16 * (1 - inp.allyJump.landProgress);
        ghostCount = inp.allyJump.airborne ? 3 : 1;
        ghostSpreadX = -dir * 6;
        ghostSpreadY = 12;
      } else {
        // Sage Lin Celestial Lotus Hover-Drop: graceful 2.5D pirouette + descending emerald trail
        if (inp.allyJump.airborne) {
          const theta = (inp.ultProg / 0.74) * Math.PI * 2;
          spinTheta = theta;
          spinDir = dir;
          scaleX *= Math.abs(thinEdgeTurnScaleX(theta, dir));
        }
        rot = Math.sin(inp.ultProg * Math.PI * 3) * 0.09 * dir;
        ghostCount = inp.allyJump.airborne ? 3 : 1;
        ghostSpreadX = 0;
        ghostSpreadY = 10;
      }
    } else {
      offsetY = -7 + Math.sin(inp.animT * 5) * 2.2;
    }
  }
  // 2. Skill Cast Choreography (S1 / S2)
  else if (inp.castAnimT > 0) {
    const cDur = inp.castDur && inp.castDur > 0 ? inp.castDur : (isMarksman ? 0.40 : (isTank ? 0.34 : 0.32));
    const cp = Math.max(0, Math.min(1, 1 - inp.castAnimT / cDur));
    flourishProg = cp;

    if (isSupport) {
      // Sage Lin: levitating lotus cast + gentle staff flourish
      const lift = Math.sin(cp * Math.PI) * 10;
      offsetY -= lift;
      offsetX += dir * Math.sin(cp * Math.PI) * 5;
      rot = dir * Math.sin(cp * Math.PI * 2) * 0.10;
      scaleX *= 1 - Math.sin(cp * Math.PI) * 0.04;
      scaleY *= 1 + Math.sin(cp * Math.PI) * 0.06;
      ghostCount = 1;
      ghostSpreadX = 0;
      ghostSpreadY = 6;
      flourishKind = "sage_cast";
    } else if (isTank) {
      // Ironwood: miniature 18px Bastion Hop-Slam with heavy touchdown squash
      const hop = cp < 0.68 ? Math.sin((cp / 0.68) * Math.PI) * 18 : 0;
      const landT = cp >= 0.68 ? (cp - 0.68) / 0.32 : 0;
      offsetY -= hop;
      offsetX += dir * Math.sin(cp * Math.PI) * 12;
      rot = cp < 0.68 ? dir * (-0.12 + (cp / 0.68) * 0.34) : dir * 0.18 * (1 - landT);
      if (landT > 0) {
        const sq = Math.sin(landT * Math.PI) * 0.16;
        scaleX *= 1 + sq;
        scaleY *= 1 - sq * 0.85;
      } else {
        scaleX *= 0.96;
        scaleY *= 1.06;
      }
      ghostCount = cp < 0.72 ? 2 : 0;
      ghostSpreadX = -dir * 8;
      ghostSpreadY = 6;
      flourishKind = "ironwood_slam";
    } else {
      // Sunpetal: agile hop-back 3-arrow volley recoil
      const hop = Math.sin(cp * Math.PI) * 14;
      const recoil = Math.sin(Math.min(1, cp * 1.35) * Math.PI);
      offsetY -= hop;
      offsetX -= dir * recoil * 12;
      rot = -dir * recoil * 0.17;
      scaleX *= 1 - recoil * 0.06;
      scaleY *= 1 + recoil * 0.07;
      ghostCount = 2;
      ghostSpreadX = dir * 9;
      ghostSpreadY = 4;
      flourishKind = "sunpetal_volley";
    }
  }
  // 3. Basic Attack Choreography (Role-Distinct Anticipation / Lunge / Recoil)
  else if (inp.attackAnimT > 0) {
    const aDur = inp.attackDur && inp.attackDur > 0 ? inp.attackDur : (isMarksman ? 0.34 : 0.36);
    const ap = Math.max(0, Math.min(1, 1 - inp.attackAnimT / aDur));
    flourishProg = ap;

    if (isTank) {
      // Ironwood (v8.49.5): 3-beat heavy Bastion Tank choreography
      const beat = ((inp.atkRow || 0) % 3 + 3) % 3;
      if (beat === 1) {
        // Hit 2: Armored 360° Pure-Code Paper-Turn Cyclone (heavy knee-coil -> 22px power-hop spin -> planted stomp)
        if (ap < 0.14) {
          const t1 = ap / 0.14;
          offsetX -= dir * t1 * 5;
          rot = -dir * 0.10 * t1;
          scaleX *= 1 + t1 * 0.08;
          scaleY *= 1 - t1 * 0.09;
          zHeight = 0;
          shadowScale = 1;
          shadowAlpha = 0.52;
        } else if (ap < 0.86) {
          const sp = (ap - 0.14) / 0.72;
          const theta = sp * Math.PI * 2;
          const hopArc = Math.sin(sp * Math.PI);
          const zH = hopArc * 22;
          const edgePinch = Math.abs(Math.sin(theta));
          spinTheta = theta;
          spinDir = dir;
          scaleX *= Math.abs(thinEdgeTurnScaleX(theta, dir)) * (1 + hopArc * 0.05);
          scaleY *= 1 + edgePinch * 0.06 - hopArc * 0.02;
          offsetX += dir * (4 + hopArc * 12);
          offsetY -= zH;
          rot = Math.sin(theta) * 0.11 * dir;
          ghostCount = 2;
          ghostSpreadX = -dir * 9;
          ghostSpreadY = 2;
          zHeight = zH;
          shadowScale = 1 - hopArc * 0.28;
          shadowAlpha = 0.52 - hopArc * 0.16;
        } else {
          const lp = (ap - 0.86) / 0.14;
          const stomp = Math.sin(lp * Math.PI);
          offsetX += dir * (5 * (1 - lp));
          scaleX *= 1 + stomp * 0.12;
          scaleY *= 1 - stomp * 0.10;
          rot = dir * 0.06 * (1 - lp);
          zHeight = 0;
          shadowScale = 1 + stomp * 0.10;
          shadowAlpha = 0.56;
        }
        flourishKind = "ironwood_bash2";
      } else if (beat === 2) {
        // Hit 3: Monumental 48px Leaping Tectonic Shield-Slam
        if (ap < 0.38) {
          const u = ap / 0.38;
          const arc = Math.sin(u * Math.PI * 0.86);
          const zH = arc * 48;
          offsetX += dir * (u * 14);
          offsetY -= zH;
          rot = -dir * (0.18 * Math.sin(u * Math.PI));
          scaleX *= 1 - arc * 0.06;
          scaleY *= 1 + arc * 0.10;
          ghostCount = u > 0.25 ? 2 : 1;
          ghostSpreadX = -dir * 7;
          ghostSpreadY = 8;
          zHeight = zH;
          shadowScale = 1 - arc * 0.42;
          shadowAlpha = 0.52 - arc * 0.24;
        } else if (ap < 0.56) {
          const sm = (ap - 0.38) / 0.18;
          const squash = Math.sin(sm * Math.PI);
          offsetX += dir * (14 + squash * 6);
          offsetY += squash * 2;
          rot = dir * (0.20 * squash);
          scaleX *= 1 + squash * 0.18;
          scaleY *= 1 - squash * 0.16;
          ghostCount = 1;
          ghostSpreadX = -dir * 6;
          ghostSpreadY = -4;
          zHeight = 0;
          shadowScale = 1 + squash * 0.20;
          shadowAlpha = 0.62;
        } else {
          const rec = (ap - 0.56) / 0.44;
          const ease = 1 - rec;
          offsetX += dir * (14 * ease);
          rot = dir * 0.08 * ease;
          scaleX *= 1 + ease * 0.05;
          scaleY *= 1 - ease * 0.04;
          zHeight = 0;
          shadowScale = 1;
          shadowAlpha = 0.50;
        }
        flourishKind = "ironwood_bash3";
      } else {
        // Hit 1: Heavy Outward Bastion Shield-Cleave (0% hero overlap)
        if (ap < 0.22) {
          const t1 = ap / 0.22;
          offsetX -= dir * t1 * 7;
          rot = -dir * t1 * 0.16;
          scaleX *= 1 + t1 * 0.07;
          scaleY *= 1 - t1 * 0.07;
        } else if (ap < 0.64) {
          const t2 = (ap - 0.22) / 0.42;
          const strike = Math.sin(t2 * Math.PI * 0.88);
          offsetX += dir * 18 * strike;
          offsetY -= strike * 3.5;
          rot = dir * (-0.12 + t2 * 0.34);
          scaleX *= 1 + strike * 0.10;
          scaleY *= 1 - strike * 0.07;
          ghostCount = 1;
          ghostSpreadX = -dir * 10;
          ghostSpreadY = 0;
        } else {
          const t3 = (ap - 0.64) / 0.36;
          const settle = 1 - t3;
          offsetX += dir * 6 * settle;
          rot = dir * 0.14 * settle;
        }
        flourishKind = "ironwood_bash";
      }
    } else if (isMarksman) {
      // Sunpetal (v8.49.8): 3-beat Solar-Blossom Marksman choreography (Hit 1 <-> Hit 2 swapped, Hit 3 Grand Crimson Arrow-Rain & Red Thunder)
      const beat = ((inp.atkRow || 0) % 3 + 3) % 3;
      if (beat === 0) {
        // Hit 1: Acrobatic 360° Pure-Code Paper-Turn Vault-Spin (nimble crouch -> 30px vault-hop spin -> feather landing)
        if (ap < 0.12) {
          const t1 = ap / 0.12;
          offsetX -= dir * t1 * 5;
          rot = -dir * 0.08 * t1;
          scaleX *= 1 + t1 * 0.06;
          scaleY *= 1 - t1 * 0.07;
          zHeight = 0;
          shadowScale = 1;
          shadowAlpha = 0.48;
        } else if (ap < 0.86) {
          const sp = (ap - 0.12) / 0.74;
          const theta = sp * Math.PI * 2;
          const vaultArc = Math.sin(sp * Math.PI);
          const zH = vaultArc * 30;
          const edgePinch = Math.abs(Math.sin(theta));
          spinTheta = theta;
          spinDir = dir;
          scaleX *= Math.abs(thinEdgeTurnScaleX(theta, dir)) * (1 + vaultArc * 0.04);
          scaleY *= 1 + edgePinch * 0.07 - vaultArc * 0.02;
          offsetX -= dir * (4 + vaultArc * 9);
          offsetY -= zH;
          rot = Math.sin(theta) * 0.11 * dir;
          ghostCount = 2;
          ghostSpreadX = dir * 9;
          ghostSpreadY = 3;
          zHeight = zH;
          shadowScale = 1 - vaultArc * 0.34;
          shadowAlpha = 0.48 - vaultArc * 0.16;
        } else {
          const lp = (ap - 0.86) / 0.14;
          const settle = Math.sin(lp * Math.PI);
          offsetX -= dir * (4 * (1 - lp));
          scaleX *= 1 + settle * 0.06;
          scaleY *= 1 - settle * 0.05;
          rot = -dir * 0.05 * (1 - lp);
          zHeight = 0;
          shadowScale = 1;
          shadowAlpha = 0.48;
        }
        flourishKind = "sunpetal_release";
      } else if (beat === 2) {
        // Hit 3: Acrobatic 48px Back-Vault Archer Leap + Forward Solar-Blossom Starfall Finisher (0% overlap)
        if (ap < 0.54) {
          const up = ap / 0.54;
          const vaultArc = Math.sin(up * Math.PI);
          const zH = vaultArc * 48;
          offsetX -= dir * vaultArc * 12;
          offsetY -= zH;
          rot = -dir * (0.16 * vaultArc);
          scaleX *= 1 - vaultArc * 0.05;
          scaleY *= 1 + vaultArc * 0.09;
          ghostCount = 2;
          ghostSpreadX = dir * 8;
          ghostSpreadY = 6;
          zHeight = zH;
          shadowScale = 1 - vaultArc * 0.40;
          shadowAlpha = 0.48 - vaultArc * 0.20;
        } else if (ap < 0.72) {
          const lp = (ap - 0.54) / 0.18;
          const spring = Math.sin(lp * Math.PI);
          offsetX -= dir * (8 * (1 - lp));
          rot = -dir * 0.08 * (1 - lp);
          scaleX *= 1 + spring * 0.08;
          scaleY *= 1 - spring * 0.07;
          ghostCount = lp < 0.45 ? 1 : 0;
          ghostSpreadX = dir * 6;
          ghostSpreadY = 3;
          zHeight = 0;
          shadowScale = 1 + spring * 0.10;
          shadowAlpha = 0.52;
        } else {
          const rec = (ap - 0.72) / 0.28;
          const ease = 1 - rec;
          offsetX -= dir * 3 * ease;
          rot = -dir * 0.04 * ease;
          zHeight = 0;
          shadowScale = 1;
          shadowAlpha = 0.48;
        }
        flourishKind = "sunpetal_release3";
      } else {
        // Hit 2: Crisp Taut Bow-Draw -> Snappy Piercing Sun-Arrow Release (0% overlap)
        if (ap < 0.24) {
          const t1 = ap / 0.24;
          offsetX -= dir * t1 * 4.5;
          offsetY -= t1 * 2.5;
          rot = -dir * t1 * 0.07;
          scaleX *= 1 - t1 * 0.05;
          scaleY *= 1 + t1 * 0.05;
        } else if (ap < 0.64) {
          const t2 = (ap - 0.24) / 0.40;
          const kick = Math.sin(t2 * Math.PI);
          offsetX -= dir * 9.5 * kick;
          offsetY -= kick * 3;
          rot = -dir * 0.13 * kick;
          scaleX *= 1 + kick * 0.06;
          scaleY *= 1 - kick * 0.05;
          ghostCount = 1;
          ghostSpreadX = dir * 8;
          ghostSpreadY = 0;
        } else {
          const t3 = (ap - 0.64) / 0.36;
          const settle = 1 - t3;
          offsetX -= dir * 3 * settle;
          rot = -dir * 0.04 * settle;
        }
        flourishKind = "sunpetal_release2";
      }
    } else {
      // Sage Lin (v8.49.2): Kai-inspired 3-beat choreography adapted to graceful Water-Lotus Support style
      const beat = ((inp.atkRow || 0) % 3 + 3) % 3;
      if (beat === 1) {
        // Hit 2: Floating Lotus 360° Pure-Code Paper-Turn (serene dip -> buoyant 26px float pirouette -> lotus settle)
        if (ap < 0.12) {
          const t1 = ap / 0.12;
          offsetX += dir * t1 * 6;
          rot = -dir * 0.07 * t1;
          scaleX *= 1 + t1 * 0.04;
          scaleY *= 1 - t1 * 0.05;
          zHeight = 0;
          shadowScale = 1;
          shadowAlpha = 0.48;
        } else if (ap < 0.88) {
          const sp = (ap - 0.12) / 0.76;
          const theta = sp * Math.PI * 2;
          const floatArc = Math.sin(sp * Math.PI);
          const zH = floatArc * 26;
          const edgePinch = Math.abs(Math.sin(theta));
          spinTheta = theta;
          spinDir = dir;
          scaleX *= Math.abs(thinEdgeTurnScaleX(theta, dir)) * (1 + floatArc * 0.03);
          scaleY *= 1 + edgePinch * 0.06 + floatArc * 0.03;
          offsetX += dir * (6 + floatArc * 10);
          offsetY -= zH;
          rot = Math.sin(theta) * 0.09 * dir;
          ghostCount = 2;
          ghostSpreadX = -dir * 8;
          ghostSpreadY = 3;
          zHeight = zH;
          shadowScale = 1 - floatArc * 0.30;
          shadowAlpha = 0.48 - floatArc * 0.15;
        } else {
          const lp = (ap - 0.88) / 0.12;
          const settle = Math.sin(lp * Math.PI);
          offsetX += dir * (6 * (1 - lp));
          scaleX *= 1 + settle * 0.05;
          scaleY *= 1 - settle * 0.04;
          rot = dir * 0.04 * (1 - lp);
          zHeight = 0;
          shadowScale = 1;
          shadowAlpha = 0.48;
        }
        flourishKind = "sage_atk2";
      } else if (beat === 2) {
        // Hit 3: Graceful 44px Levitating Lotus Ascent + Forward Celestial Dew Cascade (0% overlap)
        if (ap < 0.66) {
          const up = ap / 0.66;
          const hoverArc = Math.sin(up * Math.PI);
          const zH = hoverArc * 44;
          offsetX += dir * hoverArc * 10;
          offsetY -= zH;
          rot = dir * (-0.09 * Math.sin(up * Math.PI) + 0.05 * up);
          scaleX *= 1 - hoverArc * 0.04;
          scaleY *= 1 + hoverArc * 0.08;
          ghostCount = 2;
          ghostSpreadX = -dir * 5;
          ghostSpreadY = 7;
          zHeight = zH;
          shadowScale = 1 - hoverArc * 0.38;
          shadowAlpha = 0.48 - hoverArc * 0.18;
        } else {
          const lp = (ap - 0.66) / 0.34;
          const softLand = Math.sin(lp * Math.PI);
          offsetX += dir * (1 - lp) * 6;
          scaleX *= 1 + softLand * 0.07;
          scaleY *= 1 - softLand * 0.06;
          rot = dir * 0.06 * (1 - lp);
          ghostCount = lp < 0.35 ? 1 : 0;
          ghostSpreadX = 0;
          ghostSpreadY = 4;
          zHeight = 0;
          shadowScale = 1;
          shadowAlpha = 0.48;
        }
        flourishKind = "sage_atk3";
      } else {
        // Hit 1: Graceful Forward Lotus Staff Sweep (0% sprite overlap outward ribbon)
        const wave = Math.sin(ap * Math.PI);
        offsetX += dir * wave * 12;
        offsetY -= wave * 3.5;
        rot = dir * (0.10 - ap * 0.20);
        scaleX *= 1 + wave * 0.04;
        scaleY *= 1 - wave * 0.03;
        ghostCount = 0;
        flourishKind = "sage_atk";
      }
    }
  }

  // 4. Hit-reaction squash & subtle recoil jolt
  if (inp.hitAnimT > 0) {
    scaleX *= 1.10;
    scaleY *= 0.90;
    offsetX -= dir * 3.5;
  }

  return {
    offsetX,
    offsetY,
    rot,
    scaleX,
    scaleY,
    ghostCount,
    ghostTint,
    ghostSpreadX,
    ghostSpreadY,
    flourishKind,
    flourishProg,
    spinTheta,
    spinDir,
    zHeight,
    shadowScale,
    shadowAlpha,
  };
}

// ---------------------------------------------------------------------------
// Internal Cinema VFX Drawing Helpers (Pure Canvas2D, Zero CDN, 0% Overlap)
// ---------------------------------------------------------------------------


export function drawLotusPetal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  len: number,
  wid: number,
  ang: number,
  fill: string,
  stroke?: string,
  alpha = 1
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rays: number,
  rot: number,
  fill: string,
  alpha = 1
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.beginPath();
  for (let i = 0; i < rays * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / rays;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

