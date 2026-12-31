/**
 * v8.49.0 — Companion Action Choreography & Cinema-Grade T1->T2->T3 VFX Engine
 *
 * Scaffolds expressive, role-distinct procedural motion, anticipation/recoil,
 * afterimage ghosts, and cinema-grade T1->T2->T3 directional/forward VFX
 * (strictly 0% sprite overlap) on top of the existing 16-frame Companion
 * sprite sheets (Sage Lin, Ironwood Guardian, Sunpetal Archer).
 */

import type { ZJumpEval } from "./leapPhysics";
import { thinEdgeTurnScaleX } from "./turnSmoothing";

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

function drawLotusPetal(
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

function drawStarburst(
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

function drawSageSanctuary(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  prog: number,
  vTier: CompanionVisualTier,
  isUlt: boolean
): void {
  const fade = isUlt
    ? (prog < 0.25 ? prog / 0.25 : (prog > 0.80 ? Math.max(0, (1 - prog) / 0.20) : 1))
    : Math.sin(prog * Math.PI);
  if (fade <= 0.02) return;

  const baseR = (isUlt ? 54 : 40) * (vTier === 3 ? 1.24 : (vTier === 2 ? 1.10 : 0.94));
  const expand = 0.55 + prog * 0.55;

  // Ground Lotus Mandala Plane (flattened 2.5D ellipse)
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(1, 0.48);

  // Soft ground sanctuary glow
  const gGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, baseR * expand * 1.15);
  if (vTier === 3) {
    gGlow.addColorStop(0, "rgba(254, 249, 195, 0.62)");
    gGlow.addColorStop(0.45, "rgba(45, 212, 191, 0.36)");
    gGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
  } else if (vTier === 2) {
    gGlow.addColorStop(0, "rgba(167, 243, 208, 0.50)");
    gGlow.addColorStop(0.55, "rgba(250, 204, 21, 0.22)");
    gGlow.addColorStop(1, "rgba(20, 184, 166, 0)");
  } else {
    gGlow.addColorStop(0, "rgba(94, 234, 212, 0.38)");
    gGlow.addColorStop(1, "rgba(20, 184, 166, 0)");
  }
  ctx.globalAlpha = fade;
  ctx.fillStyle = gGlow;
  ctx.beginPath();
  ctx.arc(0, 0, baseR * expand * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // T1+: Concentric Jade Lotus Ripples
  const ringCount = vTier === 3 ? 3 : (vTier === 2 ? 2 : 2);
  for (let ri = 0; ri < ringCount; ri++) {
    const rr = baseR * (0.48 + ri * 0.28) * expand;
    ctx.globalAlpha = fade * (0.85 - ri * 0.18);
    ctx.strokeStyle = ri === 1 && vTier >= 2 ? "#fde047" : "#2dd4bf";
    ctx.lineWidth = (vTier === 3 ? 3.0 : 2.2) - ri * 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Petals unfolding on the mandala
  const petalCount = vTier === 3 ? (isUlt ? 12 : 8) : (vTier === 2 ? 6 : 4);
  const spin = prog * Math.PI * (vTier === 3 ? 1.1 : 0.7);
  for (let i = 0; i < petalCount; i++) {
    const ang = spin + (i * Math.PI * 2) / petalCount;
    const isGold = vTier >= 2 && i % 2 === 1;
    drawLotusPetal(
      ctx,
      Math.cos(ang) * baseR * 0.18,
      Math.sin(ang) * baseR * 0.18,
      baseR * (vTier === 3 ? 0.78 : 0.62) * (0.7 + prog * 0.3),
      baseR * (vTier === 3 ? 0.22 : 0.17),
      ang,
      isGold ? "rgba(253, 224, 71, 0.42)" : "rgba(45, 212, 191, 0.36)",
      isGold ? "#fef08a" : "#99f6e4",
      fade * 0.88
    );
  }

  // T2+: Braided emerald-gold spirit ribbon arcs orbiting the mandala
  if (vTier >= 2) {
    for (let bi = 0; bi < 2; bi++) {
      const startA = spin * 1.8 + bi * Math.PI;
      ctx.globalAlpha = fade * 0.86;
      ctx.strokeStyle = bi === 0 ? "#34d399" : "#facc15";
      ctx.lineWidth = vTier === 3 ? 3.4 : 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.88 * expand, startA, startA + Math.PI * 0.78);
      ctx.stroke();
    }
  }
  ctx.restore();

  // T2+: Rising braided emerald-gold spirit petals above the forward mandala
  if (vTier >= 2) {
    const pCount = vTier === 3 ? (isUlt ? 10 : 7) : 5;
    for (let i = 0; i < pCount; i++) {
      const phase = (prog * 1.4 + i / pCount) % 1;
      const ang = phase * Math.PI * 3.2 + i * 1.3;
      const rad = (20 + (1 - phase) * 26) * (vTier === 3 ? 1.15 : 0.95);
      const px = fx + Math.cos(ang) * rad;
      const py = fy - phase * (vTier === 3 ? (isUlt ? 150 : 108) : 64) + Math.sin(ang) * 8;
      drawLotusPetal(
        ctx,
        px,
        py,
        vTier === 3 ? 11 : 8.5,
        vTier === 3 ? 4.4 : 3.4,
        ang + 0.6,
        i % 2 === 0 ? "#a7f3d0" : "#fde047",
        "#ffffff",
        fade * Math.sin(phase * Math.PI) * 0.95
      );
    }
  }

  // T3: Celestial Sky-Petal Light Beam descending cleanly onto the forward mandala
  if (vTier === 3) {
    const beamH = isUlt ? 240 : 175;
    const beamW = (isUlt ? 46 : 34) * (0.78 + Math.sin(prog * Math.PI) * 0.34);
    const beamTop = fy - beamH;
    const beamGrad = ctx.createLinearGradient(fx, beamTop, fx, fy);
    beamGrad.addColorStop(0, "rgba(167, 243, 208, 0)");
    beamGrad.addColorStop(0.22, "rgba(45, 212, 191, 0.34)");
    beamGrad.addColorStop(0.75, "rgba(253, 224, 71, 0.44)");
    beamGrad.addColorStop(1, "rgba(255, 255, 255, 0.72)");

    ctx.save();
    ctx.globalAlpha = fade * 0.88;
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(fx - beamW * 0.65, beamTop);
    ctx.lineTo(fx + beamW * 0.65, beamTop);
    ctx.lineTo(fx + beamW * 0.95, fy);
    ctx.lineTo(fx - beamW * 0.95, fy);
    ctx.closePath();
    ctx.fill();

    // Crisp inner white-gold celestial core pillar
    const coreGrad = ctx.createLinearGradient(fx, beamTop + 20, fx, fy);
    coreGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    coreGrad.addColorStop(0.35, "rgba(254, 249, 195, 0.68)");
    coreGrad.addColorStop(1, "rgba(255, 255, 255, 0.95)");
    ctx.fillStyle = coreGrad;
    ctx.fillRect(fx - beamW * 0.22, beamTop + 20, beamW * 0.44, beamH - 20);

    // Sky halo ring at beam origin
    ctx.translate(fx, beamTop + 18);
    ctx.scale(1, 0.38);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = fade * 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, beamW * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Ground center starburst
    drawStarburst(ctx, fx, fy - 2, (isUlt ? 26 : 18) * fade, 5, 8, prog * 2, "#fefce8", fade * 0.92);
  }
}

function drawIronwoodBastionImpact(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  prog: number,
  vTier: CompanionVisualTier,
  isUlt: boolean
): void {
  const fade = Math.max(0, 1 - prog);
  if (fade <= 0.02) return;
  const punch = Math.sin(Math.min(1, prog * 1.8) * Math.PI * 0.5);
  const baseR = (isUlt ? 64 : 48) * (vTier === 3 ? 1.24 : (vTier === 2 ? 1.10 : 0.94));

  // 1. Ground shockwave + molten fissures (flattened 2.5D)
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(1, 0.48);

  // Heated crater core glow
  const cGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, baseR * (0.7 + prog * 0.6));
  if (vTier === 3) {
    cGlow.addColorStop(0, "rgba(255, 251, 235, 0.85)");
    cGlow.addColorStop(0.35, "rgba(251, 191, 36, 0.55)");
    cGlow.addColorStop(0.75, "rgba(234, 88, 12, 0.28)");
    cGlow.addColorStop(1, "rgba(180, 83, 9, 0)");
  } else if (vTier === 2) {
    cGlow.addColorStop(0, "rgba(254, 240, 138, 0.70)");
    cGlow.addColorStop(0.45, "rgba(249, 115, 22, 0.40)");
    cGlow.addColorStop(1, "rgba(245, 158, 11, 0)");
  } else {
    cGlow.addColorStop(0, "rgba(253, 224, 71, 0.50)");
    cGlow.addColorStop(1, "rgba(245, 158, 11, 0)");
  }
  ctx.globalAlpha = fade;
  ctx.fillStyle = cGlow;
  ctx.beginPath();
  ctx.arc(0, 0, baseR * (0.7 + prog * 0.6), 0, Math.PI * 2);
  ctx.fill();

  // T1+: Expanding Amber Shield Shockwave Ring(s)
  const rings = vTier === 3 ? 3 : (vTier === 2 ? 2 : 2);
  for (let ri = 0; ri < rings; ri++) {
    const rr = baseR * (0.45 + prog * (0.78 + ri * 0.22));
    ctx.globalAlpha = fade * (0.9 - ri * 0.2);
    ctx.strokeStyle = ri === 0 ? "#fef08a" : (vTier >= 2 ? "#f97316" : "#f59e0b");
    ctx.lineWidth = (vTier === 3 ? 4.4 : 3.2) - ri * 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // T2+: Molten-Earth Fissure Cracks radiating cleanly from forward slam center
  if (vTier >= 2) {
    const cracks = vTier === 3 ? (isUlt ? 8 : 6) : 5;
    for (let ci = 0; ci < cracks; ci++) {
      const ang = (ci * Math.PI * 2) / cracks + 0.24;
      const len = baseR * (0.72 + punch * 0.52) * (ci % 2 === 0 ? 1.0 : 0.78);
      const midA = ang + (ci % 2 === 0 ? 0.14 : -0.14);
      const x1 = Math.cos(midA) * len * 0.52;
      const y1 = Math.sin(midA) * len * 0.52;
      const x2 = Math.cos(ang) * len;
      const y2 = Math.sin(ang) * len;

      // Outer molten magma halo
      ctx.globalAlpha = fade * 0.75;
      ctx.strokeStyle = "#ea580c";
      ctx.lineWidth = vTier === 3 ? 6.4 : 4.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.stroke();

      // White-gold molten core
      ctx.globalAlpha = fade * 0.96;
      ctx.strokeStyle = "#fef9c3";
      ctx.lineWidth = vTier === 3 ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // T2+: Rising molten ember sparks
  if (vTier >= 2) {
    const sparks = vTier === 3 ? 10 : 6;
    for (let si = 0; si < sparks; si++) {
      const ang = (si * Math.PI * 2) / sparks + 0.5;
      const spread = (18 + prog * 46) * (vTier === 3 ? 1.15 : 0.95);
      const sx = fx + Math.cos(ang) * spread;
      const sy = fy - Math.sin(Math.min(1, prog * 1.15) * Math.PI) * (36 + (si % 3) * 18) + Math.sin(ang) * 10;
      ctx.save();
      ctx.globalAlpha = fade * 0.92;
      ctx.fillStyle = si % 2 === 0 ? "#fef08a" : "#fb923c";
      ctx.beginPath();
      ctx.arc(sx, sy, vTier === 3 ? 3.2 : 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // T3: Gilded Bastion Quake Pillars & Runic Dome Flash (strictly in front of Ironwood)
  if (vTier === 3) {
    const pillarRise = Math.sin(Math.min(1, prog * 1.35) * Math.PI);
    const pillars = isUlt
      ? [
          { dx: -42, dy: 6, w: 15, h: 62, tilt: -0.18 },
          { dx: -18, dy: -6, w: 18, h: 86, tilt: -0.07 },
          { dx: 6, dy: 2, w: 20, h: 96, tilt: 0.04 },
          { dx: 30, dy: -4, w: 17, h: 78, tilt: 0.12 },
          { dx: 48, dy: 8, w: 14, h: 56, tilt: 0.22 },
        ]
      : [
          { dx: -26, dy: 4, w: 14, h: 56, tilt: -0.14 },
          { dx: 0, dy: -4, w: 18, h: 74, tilt: 0.02 },
          { dx: 26, dy: 5, w: 14, h: 58, tilt: 0.15 },
        ];

    for (const pl of pillars) {
      const ph = pl.h * Math.max(0.15, pillarRise);
      ctx.save();
      ctx.translate(fx + pl.dx, fy + pl.dy);
      ctx.rotate(pl.tilt);
      ctx.globalAlpha = fade * 0.94;
      const pGrad = ctx.createLinearGradient(0, -ph, 0, 0);
      pGrad.addColorStop(0, "#fefce8");
      pGrad.addColorStop(0.35, "#fbbf24");
      pGrad.addColorStop(0.85, "#b45309");
      pGrad.addColorStop(1, "rgba(120, 53, 15, 0.2)");
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(-pl.w * 0.55, 0);
      ctx.lineTo(-pl.w * 0.26, -ph * 0.86);
      ctx.lineTo(0, -ph);
      ctx.lineTo(pl.w * 0.28, -ph * 0.84);
      ctx.lineTo(pl.w * 0.55, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#fef9c3";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Translucent Hexagonal Runic Dome Flash arching cleanly over the forward impact zone
    const domeR = (isUlt ? 76 : 56) * (0.72 + prog * 0.36);
    ctx.save();
    ctx.translate(fx, fy + 2);
    ctx.globalAlpha = fade * 0.62;
    const domeGrad = ctx.createRadialGradient(0, -domeR * 0.35, 8, 0, -domeR * 0.2, domeR);
    domeGrad.addColorStop(0, "rgba(254, 249, 195, 0.08)");
    domeGrad.addColorStop(0.75, "rgba(251, 191, 36, 0.28)");
    domeGrad.addColorStop(1, "rgba(254, 240, 138, 0.65)");
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, domeR, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp gilded dome rim & faceted rune ribs
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, domeR, Math.PI, 0);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = fade * 0.55;
    for (let rib = -2; rib <= 2; rib++) {
      const rx = (rib / 2.5) * domeR;
      const ry = -Math.sqrt(Math.max(0, domeR * domeR - rx * rx));
      ctx.beginPath();
      ctx.moveTo(rx * 0.35, 0);
      ctx.lineTo(rx, ry);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSunpetalVolleyOrRain(
  ctx: CanvasRenderingContext2D,
  launchX: number,
  launchY: number,
  fx: number,
  fy: number,
  dir: number,
  prog: number,
  vTier: CompanionVisualTier,
  isUlt: boolean
): void {
  const fade = isUlt
    ? (prog < 0.20 ? prog / 0.20 : (prog > 0.85 ? Math.max(0, (1 - prog) / 0.15) : 1))
    : Math.sin(prog * Math.PI);
  if (fade <= 0.02) return;

  // 1. Bow-Launch Corona / Twin-Arc Trails (strictly ahead of Sunpetal)
  if (!isUlt || prog < 0.72) {
    const arcAlpha = fade * (isUlt ? 0.82 : 0.92);
    if (vTier === 1) {
      // T1: Crisp solar bow-flare + 3 clean straight solar arrow streaks
      drawStarburst(ctx, launchX, launchY, 16, 4.5, 4, prog * 1.4, "#fef08a", arcAlpha);
      for (let i = -1; i <= 1; i++) {
        const ang = (dir > 0 ? 0 : Math.PI) + i * 0.22;
        const len = 34 + prog * 48;
        ctx.save();
        ctx.globalAlpha = arcAlpha * 0.9;
        ctx.strokeStyle = i === 0 ? "#fefce8" : "#facc15";
        ctx.lineWidth = i === 0 ? 2.6 : 1.9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(launchX, launchY);
        ctx.lineTo(launchX + Math.cos(ang) * len, launchY + Math.sin(ang) * len);
        ctx.stroke();
        ctx.restore();
      }
    } else if (vTier === 2) {
      // T2: Twin-arc rose-gold volley trails sweeping smoothly into the forward target zone
      for (let bi = 0; bi < 2; bi++) {
        const bend = (bi === 0 ? -34 : 26) * (0.7 + prog * 0.35);
        const midX = (launchX + fx) * 0.5;
        const midY = (launchY + fy) * 0.5 + bend;
        ctx.save();
        ctx.globalAlpha = arcAlpha * 0.55;
        ctx.strokeStyle = bi === 0 ? "#fb7185" : "#fbbf24";
        ctx.lineWidth = 6.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(launchX, launchY);
        ctx.quadraticCurveTo(midX, midY, fx, fy - 4);
        ctx.stroke();

        ctx.globalAlpha = arcAlpha * 0.96;
        ctx.strokeStyle = "#fff1f2";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(launchX, launchY);
        ctx.quadraticCurveTo(midX, midY, fx, fy - 4);
        ctx.stroke();
        ctx.restore();
      }
      drawStarburst(ctx, fx, fy - 4, 22 * (0.6 + prog * 0.5), 5.5, 6, prog * 2.4, "#fda4af", arcAlpha * 0.9);
      drawStarburst(ctx, fx, fy - 4, 12, 3.2, 6, -prog * 2.4, "#fffbeb", arcAlpha);
    } else {
      // T3: High-arc rose-gold & solar-white launch corona + luminous starburst rain onto forward zone
      ctx.save();
      ctx.translate(launchX, launchY);
      ctx.globalAlpha = arcAlpha * 0.85;
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 24 + prog * 14, dir > 0 ? -0.95 : Math.PI - 0.95, dir > 0 ? 0.95 : Math.PI + 0.95);
      ctx.stroke();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 17 + prog * 10, dir > 0 ? -0.75 : Math.PI - 0.75, dir > 0 ? 0.75 : Math.PI + 0.75);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. T3 (and Ult T1/T2) Forward Luminous Starburst Rain strictly in front of Sunpetal
  if (vTier === 3 || isUlt) {
    const lanceCount = vTier === 3 ? (isUlt ? 9 : 6) : (vTier === 2 ? 5 : 4);
    const rainSpread = vTier === 3 ? (isUlt ? 64 : 48) : 40;

    // Ground impact corona ellipse at forward zone
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(1, 0.48);
    ctx.globalAlpha = fade * (vTier === 3 ? 0.82 : 0.62);
    ctx.strokeStyle = vTier === 3 ? "#fb7185" : (vTier === 2 ? "#fda4af" : "#facc15");
    ctx.lineWidth = vTier === 3 ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, rainSpread * (0.65 + prog * 0.45), 0, Math.PI * 2);
    ctx.stroke();
    if (vTier === 3) {
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, rainSpread * 0.65 * (0.7 + prog * 0.35), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    for (let i = 0; i < lanceCount; i++) {
      const stagger = (i * 0.08) % 0.42;
      const lp = Math.max(0, Math.min(1, (prog - stagger * 0.6) / 0.55));
      if (lp <= 0.01) continue;
      const offsetNorm = lanceCount > 1 ? (i / (lanceCount - 1)) * 2 - 1 : 0;
      const tx = fx + offsetNorm * rainSpread * 0.88;
      const ty = fy + Math.sin(i * 2.1) * 12;
      const skyX = tx - dir * 48;
      const skyY = ty - (vTier === 3 ? 195 : 140);

      // Tapered luminous arrow lance descending from sky
      const headT = Math.min(1, lp * 1.45);
      const tailT = Math.max(0, headT - 0.52);
      const hx = skyX + (tx - skyX) * headT;
      const hy = skyY + (ty - skyY) * headT;
      const sx = skyX + (tx - skyX) * tailT;
      const sy = skyY + (ty - skyY) * tailT;
      const lAlpha = fade * (lp < 0.82 ? 0.95 : Math.max(0, (1 - lp) / 0.18));

      ctx.save();
      ctx.lineCap = "round";
      ctx.globalAlpha = lAlpha * 0.52;
      ctx.strokeStyle = vTier === 3 ? (i % 2 === 0 ? "#fb7185" : "#facc15") : (vTier === 2 ? "#fb7185" : "#facc15");
      ctx.lineWidth = vTier === 3 ? 6.4 : 4.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy); ctx.lineTo(hx, hy);
      ctx.stroke();

      ctx.globalAlpha = lAlpha;
      ctx.strokeStyle = "#fffbeb";
      ctx.lineWidth = vTier === 3 ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.moveTo(sx, sy); ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.restore();

      // Blooming 8-point starburst upon ground impact
      if (headT >= 0.92) {
        const burstP = Math.min(1, (lp - 0.60) / 0.40);
        const bAlpha = fade * Math.sin(Math.max(0.05, 1 - burstP) * Math.PI * 0.5);
        const bR = (vTier === 3 ? 22 : 14) * (0.65 + burstP * 0.55);
        drawStarburst(ctx, tx, ty, bR, bR * 0.24, vTier === 3 ? 8 : 4, i + prog * 3, i % 2 === 0 ? "#fb7185" : "#fde047", bAlpha * 0.88);
        drawStarburst(ctx, tx, ty, bR * 0.55, bR * 0.16, 4, -prog * 3, "#ffffff", bAlpha);
      }
    }
  }
}

/**
 * Renders cinema-grade, role-specific T1->T2->T3 directional & forward action VFX
 * strictly ahead of the companion so the character sprite maintains 0% overlap.
 */

/**
 * v8.49.4 — Cinema Visual Polish Gate: Sage Lin Hit 2
 * Floating Aqua-Jade Silk Ribbon + Depth-Sorted Orbiting Cel-Shaded Water Bubbles
 * wrapping gracefully around her 360° pure-code paper-turn pirouette.
 */
function drawSagePaperTurnRibbon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: number,
  prog: number,
  vTier: CompanionVisualTier
): void {
  if (prog < 0.12 || prog > 0.88) return;
  const sp = (prog - 0.12) / 0.76;
  const theta = sp * Math.PI * 2;
  const fade = Math.sin(sp * Math.PI);
  const edgeFlash = Math.pow(Math.abs(Math.sin(theta)), 3);
  const rx = (36 + (vTier - 1) * 6) * (0.92 + fade * 0.12);
  const ry = 16 + (vTier - 1) * 3.0;

  ctx.save();
  ctx.translate(cx, cy + 2);

  // Back-hemisphere orbiting cel-shaded water bubbles (behind ribbon crest)
  const bubbleCount = vTier === 3 ? 9 : (vTier === 2 ? 6 : 4);
  const startA = theta * dir - Math.PI * 0.4;
  const endA = startA + Math.PI * (1.28 + vTier * 0.14);

  for (let i = 0; i < bubbleCount; i++) {
    const a = endA - i * ((Math.PI * 1.65) / bubbleCount);
    const depth = Math.sin(a);
    if (depth >= 0) continue;
    const bx = Math.cos(a) * rx * 1.08;
    const by = depth * ry * 1.08 - 6 + Math.cos(a * 2 + sp * 5) * 4;
    const br = (vTier === 3 ? 8.2 : (vTier === 2 ? 6.6 : 5.2)) * (0.76 + (i % 3) * 0.16) * (0.85 + (depth + 1) * 0.15);
    drawWaterBubble(ctx, bx, by, br, fade * 0.82, vTier, sp * 10 + i * 1.7);
  }

  // Volumetric razor-thin vertical aqua shimmer at 90° / 270°
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (edgeFlash > 0.22) {
    const eg = ctx.createRadialGradient(0, -4, 1, 0, -4, 26 + vTier * 5);
    eg.addColorStop(0, "rgba(255, 255, 255, 0.78)");
    eg.addColorStop(0.45, vTier === 3 ? "rgba(126, 249, 255, 0.48)" : "rgba(94, 234, 212, 0.45)");
    eg.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.globalAlpha = edgeFlash * fade * 0.86;
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.ellipse(0, -4, 12 + vTier * 2, 36 + vTier * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wrapping liquid aqua-cyan & pearl-white double silk ribbon
  ctx.save();
  ctx.scale(1, ry / rx);
  ctx.globalAlpha = fade * 0.46;
  ctx.strokeStyle = vTier === 3 ? "#38bdf8" : "#2dd4bf";
  ctx.lineWidth = (vTier === 3 ? 11.5 : 8.5) * (rx / ry) * 0.36;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, rx, startA, endA);
  ctx.stroke();

  ctx.globalAlpha = fade * 0.90;
  ctx.strokeStyle = vTier === 3 ? "#a5f3fc" : (vTier === 2 ? "#7ef9ff" : "#99f6e4");
  ctx.lineWidth = (vTier === 3 ? 4.6 : 3.4) * (rx / ry) * 0.42;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.94, startA + 0.22, endA);
  ctx.stroke();

  ctx.globalAlpha = fade * 0.95;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.8 * (rx / ry) * 0.45;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.96, endA - 0.92, endA);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Front-hemisphere orbiting cel-shaded water bubbles + trailing glossy water droplets
  for (let i = 0; i < bubbleCount; i++) {
    const a = endA - i * ((Math.PI * 1.65) / bubbleCount);
    const depth = Math.sin(a);
    if (depth < 0) continue;
    const bx = Math.cos(a) * rx * 1.08;
    const by = depth * ry * 1.08 - 4 + Math.cos(a * 2 + sp * 5) * 4;
    const br = (vTier === 3 ? 9.6 : (vTier === 2 ? 7.6 : 6.0)) * (0.78 + (i % 3) * 0.18) * (0.94 + depth * 0.16);
    drawWaterBubble(ctx, bx, by, br, fade * 0.96, vTier, sp * 11 + i * 1.9);
  }

  const dropCount = vTier === 3 ? 6 : (vTier === 2 ? 4 : 3);
  for (let i = 0; i < dropCount; i++) {
    const a = endA - i * 0.48;
    const dx = Math.cos(a) * (rx * 1.18 + (i % 2) * 5);
    const dy = Math.sin(a) * (ry * 1.16) - 6;
    const tangent = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx) + (dir < 0 ? Math.PI : 0);
    drawWaterDroplet(ctx, dx, dy, 8 + vTier * 1.8, 2.4 + vTier * 0.4, tangent, fade * 0.90, "#7ef9ff");
  }

  ctx.restore();
}

/**
 * v8.49.4 — Studio Anime Cel-Shaded Liquid Water Bubble
 * High-contrast dark-teal refractive interior, wavy cyan-mint meniscus, glossy aqua rim,
 * dual pure-white specular crescents, and organic liquid surface-tension wobble.
 */
function drawWaterBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  vTier: CompanionVisualTier,
  wobblePhase = 0
): void {
  if (alpha <= 0.02 || r <= 1.2) return;
  const a = Math.max(0, Math.min(1, alpha));
  const wob = Math.sin(wobblePhase) * 0.055;
  const sx = 1 + wob;
  const sy = 1 - wob;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.globalAlpha = a;

  // 1. Subtle volumetric aqua separation halo (keeps bubble crisp on dark arenas)
  if (r >= 6) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, r * 1.38);
    halo.addColorStop(0, vTier === 3 ? "rgba(126, 249, 255, 0.30)" : "rgba(56, 189, 248, 0.22)");
    halo.addColorStop(1, "rgba(14, 165, 233, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Deep translucent navy-teal liquid core (high-contrast cel depth)
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  const coreGrad = ctx.createRadialGradient(-r * 0.22, -r * 0.22, r * 0.08, 0, 0, r * 1.05);
  coreGrad.addColorStop(0, "rgba(16, 36, 54, 0.56)");
  coreGrad.addColorStop(0.55, "rgba(9, 22, 36, 0.78)");
  coreGrad.addColorStop(1, "rgba(18, 62, 84, 0.88)");
  ctx.fillStyle = coreGrad;
  ctx.fillRect(-r - 2, -r - 2, r * 2 + 4, r * 2 + 4);

  // 3. Mid-tone slate-teal internal liquid refraction lobe (reference interior silhouette)
  if (r >= 4.5) {
    ctx.fillStyle = vTier === 3 ? "rgba(116, 188, 206, 0.64)" : "rgba(94, 160, 180, 0.58)";
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, r * 0.72);
    ctx.bezierCurveTo(-r * 0.72, r * 0.08, -r * 0.26, -r * 0.54, r * 0.24, -r * 0.44);
    ctx.bezierCurveTo(r * 0.68, -r * 0.34, r * 0.74, r * 0.32, r * 0.36, r * 0.68);
    ctx.bezierCurveTo(r * 0.06, r * 0.92, -r * 0.32, r * 0.90, -r * 0.55, r * 0.72);
    ctx.closePath();
    ctx.fill();

    // Dark obsidian-navy inner cavity curve (signature anime liquid contrast)
    ctx.fillStyle = "rgba(8, 17, 29, 0.76)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.14, -r * 0.16, r * 0.42, r * 0.34, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Sculpted wavy cel-shaded bright cyan-mint liquid meniscus hugging lower-right rim
  ctx.fillStyle = vTier === 3 ? "#8bfaff" : "#67e8f9";
  ctx.beginPath();
  ctx.moveTo(r * 0.02, -r * 0.98);
  ctx.bezierCurveTo(r * 0.88, -r * 0.82, r * 1.06, r * 0.18, r * 0.56, r * 0.82);
  ctx.bezierCurveTo(r * 0.10, r * 1.06, -r * 0.62, r * 0.96, -r * 0.86, r * 0.56);
  ctx.bezierCurveTo(-r * 0.46, r * 0.80, -r * 0.04, r * 0.74, r * 0.24, r * 0.46);
  ctx.bezierCurveTo(r * 0.42, r * 0.28, r * 0.32, r * 0.04, r * 0.52, -r * 0.12);
  ctx.bezierCurveTo(r * 0.68, -r * 0.26, r * 0.52, -r * 0.68, r * 0.02, -r * 0.98);
  ctx.closePath();
  ctx.fill();

  // Bright mint-white secondary rim edge inside the meniscus
  if (r >= 6) {
    ctx.fillStyle = "rgba(224, 252, 255, 0.78)";
    ctx.beginPath();
    ctx.arc(r * 0.18, r * 0.18, r * 0.78, -0.35, 1.15);
    ctx.arc(r * 0.10, r * 0.10, r * 0.68, 1.15, -0.35, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 5. Crisp outer glossy cyan-aqua contour rim
  ctx.strokeStyle = vTier === 3 ? "#a5f3fc" : "#7ef9ff";
  ctx.lineWidth = Math.max(1.3, r * 0.095);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle iridescent pearl-gold accent arc on T3
  if (vTier === 3 && r >= 8) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
    ctx.lineWidth = Math.max(1.2, r * 0.06);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.04, 0.25, 1.35);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Sculpted pure-white glossy bean specular (upper-left) + lower-left curved glint
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.44, Math.max(1.5, r * 0.26), Math.max(1.0, r * 0.13), -0.68, 0, Math.PI * 2);
  ctx.fill();

  if (r >= 5) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1.3, r * 0.12);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 2.38, 2.95);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(r * 0.28, -r * 0.54, Math.max(1.0, r * 0.095), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWaterDroplet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  rad: number,
  angle: number,
  alpha: number,
  tint = "#7ef9ff"
): void {
  if (alpha <= 0.02 || len <= 1) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Crisp cel-shaded droplet silhouette
  const dg = ctx.createLinearGradient(-len, 0, rad, 0);
  dg.addColorStop(0, "rgba(14, 116, 144, 0.45)");
  dg.addColorStop(0.45, tint);
  dg.addColorStop(1, "#e0fbff");
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.quadraticCurveTo(-len * 0.18, -rad * 1.18, rad, 0);
  ctx.quadraticCurveTo(-len * 0.18, rad * 1.18, -len, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#cffafe";
  ctx.lineWidth = Math.max(0.7, rad * 0.22);
  ctx.stroke();

  // Pure-white specular bead along nose
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(rad * 0.14, -rad * 0.26, Math.max(1.1, rad * 0.48), Math.max(0.7, rad * 0.24), -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * v8.49.4 — Reference-Matched Cel-Shaded Bubble Rupture & Explosion
 * Translates the 3x3 anime bubble-burst sheet into 3 progressive fluid stages:
 *   Stage A (0.00..0.38): Torn crescent shell + curling aqua splash-sheet tongues + pressure flash
 *   Stage B (0.24..0.84): Shattering curved liquid arcs + radial ballistic droplet spray
 *   Stage C (0.36..1.00): Ground caustic puddle ripples + rising residual mini-bubbles
 */
function drawBubbleRuptureShell(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  groundY: number,
  baseR: number,
  burstP: number,
  vTier: CompanionVisualTier,
  dir: number
): void {
  const bp = Math.max(0, Math.min(1, burstP));
  if (bp <= 0.005 || bp >= 0.995) return;
  const env = Math.sin(bp * Math.PI);

  ctx.save();

  // 0. Instant pressure-pop optical flash ring at rupture start (bp 0.00..0.32)
  if (bp < 0.36) {
    const fp = bp / 0.36;
    const fEnv = Math.sin(fp * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const flashR = baseR * (0.95 + fp * 0.92);
    const fg = ctx.createRadialGradient(fx, fy, baseR * 0.12, fx, fy, flashR);
    fg.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    fg.addColorStop(0.45, "rgba(126, 249, 255, 0.45)");
    fg.addColorStop(1, "rgba(14, 165, 233, 0)");
    ctx.globalAlpha = fEnv * (vTier === 3 ? 0.92 : 0.74);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(fx, fy, flashR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = (vTier === 3 ? 3.8 : 2.5) * (1 - fp * 0.65);
    ctx.beginPath();
    ctx.arc(fx, fy, baseR * (1.02 + fp * 0.68), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 1. Stage A (bp 0.00..0.46): Tearing Cel-Shaded Liquid Crescent Shell + Curling Splash Sheet
  if (bp < 0.48) {
    const tp = bp / 0.48;
    const tearFade = Math.max(0, 1 - tp * 1.05);
    const expandR = baseR * (1.0 + tp * 0.34);

    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(dir, 1);
    ctx.globalAlpha = Math.min(1, tearFade * 1.35);

    // Remaining torn crescent shell (left/bottom arc) with dark-teal interior & wavy cyan meniscus
    const gapHalf = 0.45 + tp * 1.45;
    const shellStart = gapHalf;
    const shellEnd = Math.PI * 2 - gapHalf;

    // Dark-teal liquid shell body
    ctx.strokeStyle = "rgba(24, 78, 98, 0.82)";
    ctx.lineWidth = Math.max(4, baseR * 0.34 * (1 - tp * 0.55));
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, expandR * 0.88, shellStart, shellEnd);
    ctx.stroke();

    // Bright cyan-mint wavy outer liquid rim
    ctx.strokeStyle = vTier === 3 ? "#8bfaff" : "#67e8f9";
    ctx.lineWidth = Math.max(2.6, baseR * 0.20 * (1 - tp * 0.48));
    ctx.beginPath();
    ctx.arc(0, 0, expandR, shellStart - 0.12, shellEnd + 0.12);
    ctx.stroke();

    // Crisp pure-white glossy rim highlight along intact back curve
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1.5, baseR * 0.095 * (1 - tp * 0.4));
    ctx.beginPath();
    ctx.arc(0, 0, expandR * 0.86, Math.PI * 0.72, Math.PI * 1.24);
    ctx.stroke();

    // Sculpted curling aqua liquid splash-sheet tongues tearing outward (top-left/top-mid ref panels)
    const tongues = vTier === 3 ? 5 : (vTier === 2 ? 4 : 3);
    for (let i = 0; i < tongues; i++) {
      const a = -0.95 + (i / Math.max(1, tongues - 1)) * 1.9 + Math.sin(i * 2.1) * 0.15;
      const reach = expandR * (1.05 + tp * (0.75 + (i % 2) * 0.32));
      const baseX0 = Math.cos(a) * expandR * 0.74;
      const baseY0 = Math.sin(a) * expandR * 0.74;
      const tipX = Math.cos(a) * reach;
      const tipY = Math.sin(a) * reach + tp * 14;
      const ctrlX = Math.cos(a - 0.22) * reach * 0.72;
      const ctrlY = Math.sin(a - 0.22) * reach * 0.72 - 10 * (1 - tp);

      // Deep cyan underside shadow
      ctx.strokeStyle = "rgba(14, 116, 144, 0.85)";
      ctx.lineWidth = Math.max(3.0, baseR * 0.22 * (1 - tp * 0.55));
      ctx.beginPath();
      ctx.moveTo(baseX0, baseY0);
      ctx.quadraticCurveTo(ctrlX, ctrlY + 2, tipX, tipY + 2);
      ctx.stroke();

      // Vibrant cyan-mint liquid tongue
      ctx.strokeStyle = "#7ef9ff";
      ctx.lineWidth = Math.max(2.0, baseR * 0.14 * (1 - tp * 0.52));
      ctx.beginPath();
      ctx.moveTo(baseX0, baseY0);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();

      // White foam edge crest
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1.1, baseR * 0.055 * (1 - tp * 0.45));
      ctx.beginPath();
      ctx.moveTo(baseX0, baseY0 - 1);
      ctx.quadraticCurveTo(ctrlX, ctrlY - 2, tipX, tipY - 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Stage B (bp 0.18..0.86): Shattering Curved Cel-Shaded Liquid Arcs (center ref panel)
  if (bp >= 0.16 && bp <= 0.88) {
    const sp = (bp - 0.16) / 0.72;
    const sFade = Math.sin(sp * Math.PI);
    const arcCount = vTier === 3 ? 5 : (vTier === 2 ? 4 : 3);
    ctx.save();
    ctx.translate(fx, fy);
    for (let i = 0; i < arcCount; i++) {
      const baseAng = (i * Math.PI * 2) / arcCount + 0.35 + sp * 0.35 * (i % 2 === 0 ? 1 : -1);
      const span = (0.78 - sp * 0.46) * (i % 2 === 0 ? 1.05 : 0.82);
      const rad = baseR * (1.08 + sp * (0.85 + (i % 3) * 0.18));
      const dropY = sp * sp * 22;

      ctx.globalAlpha = sFade * 0.90;
      ctx.lineCap = "round";
      // Teal-slate depth ribbon
      ctx.strokeStyle = "rgba(45, 118, 138, 0.82)";
      ctx.lineWidth = Math.max(2.6, baseR * 0.18 * (1 - sp * 0.62));
      ctx.beginPath();
      ctx.arc(0, dropY, rad, baseAng, baseAng + span);
      ctx.stroke();

      // Bright cyan cel-shaded outer arc
      ctx.strokeStyle = i % 2 === 0 ? "#7ef9ff" : "#67e8f9";
      ctx.lineWidth = Math.max(1.8, baseR * 0.11 * (1 - sp * 0.58));
      ctx.beginPath();
      ctx.arc(0, dropY, rad + 1.5, baseAng + 0.04, baseAng + span - 0.04);
      ctx.stroke();

      // Specular white bead at leading tip
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1.1, baseR * 0.05 * (1 - sp * 0.5));
      ctx.beginPath();
      ctx.arc(0, dropY, rad + 1.5, baseAng + span * 0.62, baseAng + span * 0.94);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Radial Ballistic Flying Glossy Water Droplets (matching all reference panels)
  const dropCount = vTier === 3 ? 22 : (vTier === 2 ? 14 : 9);
  for (let i = 0; i < dropCount; i++) {
    const ang = (i * Math.PI * 2) / dropCount + Math.sin(i * 3.7) * 0.18;
    const spd = (0.76 + ((i * 29) % 11) * 0.055) * baseR * (vTier === 3 ? 2.55 : (vTier === 2 ? 2.15 : 1.75));
    const dt = bp * 0.88;
    const grav = 145;
    const dx = fx + Math.cos(ang) * (baseR * 0.52 + spd * dt);
    const dy = fy + Math.sin(ang) * (baseR * 0.52 + spd * dt) + 0.5 * grav * dt * dt;
    const curVx = Math.cos(ang) * spd;
    const curVy = Math.sin(ang) * spd + grav * dt;
    const flyAng = Math.atan2(curVy, curVx || 0.001);
    const dLen = (vTier === 3 ? 12.5 : (vTier === 2 ? 9.5 : 7.5)) * (0.72 + (i % 3) * 0.22) * (1 - bp * 0.35);
    const dRad = (vTier === 3 ? 3.8 : (vTier === 2 ? 3.0 : 2.3)) * (0.78 + (i % 3) * 0.18) * (1 - bp * 0.30);
    drawWaterDroplet(ctx, dx, dy, dLen, dRad, flyAng, env * 0.96, i % 3 === 0 ? "#a5f3fc" : "#7ef9ff");
  }

  // 4. Stage C: Expanding Ground Aqua Puddle Ripples + Rising Residual Mini Cel-Bubbles
  if (bp >= 0.12) {
    const gp = (bp - 0.12) / 0.88;
    const gEnv = Math.sin(gp * Math.PI);
    const puddleR = baseR * (1.05 + gp * (vTier === 3 ? 1.25 : 0.95));

    ctx.save();
    ctx.translate(fx, groundY);
    ctx.scale(1, 0.44);
    ctx.globalCompositeOperation = "lighter";
    const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, puddleR);
    pg.addColorStop(0, vTier === 3 ? "rgba(207, 250, 254, 0.72)" : "rgba(165, 243, 252, 0.54)");
    pg.addColorStop(0.55, "rgba(56, 189, 248, 0.30)");
    pg.addColorStop(1, "rgba(14, 165, 233, 0)");
    ctx.globalAlpha = gEnv * 0.90;
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, puddleR, 0, Math.PI * 2);
    ctx.fill();

    const rings = vTier === 3 ? 3 : 2;
    for (let ri = 0; ri < rings; ri++) {
      ctx.globalAlpha = gEnv * (0.90 - ri * 0.22);
      ctx.strokeStyle = ri === 0 ? "#ffffff" : "#7ef9ff";
      ctx.lineWidth = (vTier === 3 ? 3.0 : 2.1) - ri * 0.45;
      ctx.beginPath();
      ctx.arc(0, 0, puddleR * (0.48 + ri * 0.28), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Rising iridescent residual mini cel-bubbles
    const miniCount = vTier === 3 ? 9 : (vTier === 2 ? 5 : 3);
    for (let i = 0; i < miniCount; i++) {
      const frac = (i / Math.max(1, miniCount - 1)) * 2 - 1;
      const mx = fx + frac * baseR * 1.15 + Math.sin(gp * 7 + i * 2.1) * 6;
      const my = fy + (groundY - fy) * 0.35 - gp * (48 + (i % 3) * 20);
      const mr = (vTier === 3 ? 6.5 : 4.8) + (i % 3) * 2.0;
      drawWaterBubble(ctx, mx, my, mr, gEnv * 0.90, vTier, gp * 9 + i * 1.6);
    }
  }

  ctx.restore();
}

/**
 * v8.49.4 — Sage Lin Hit 3: Giant Cel-Shaded Water Bubble Formation & Explosive Rupture
 * Strictly IN FRONT of Sage Lin (0% sprite overlap):
 *   Act 1 (0.00..0.44): Caustic ground pool + converging droplets inflate a Giant Cel-Shaded Water Bubble
 *                       (T1: 30px, T2: 42px, T3: 56px) with elastic wobble & surface-tension shimmer.
 *   Act 2 (0.44..1.00): The formed giant bubble ruptures & explodes directly in place into tearing
 *                       cel-shaded liquid crescents, curling splash sheets, ballistic droplets & ground ripples.
 */
function drawSageCelestialCascade(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  prog: number,
  vTier: CompanionVisualTier,
  dir = 1
): void {
  if (prog < 0.14 || prog > 0.99) return;
  const p = (prog - 0.14) / 0.85;
  const maxR = vTier === 3 ? 56 : (vTier === 2 ? 42 : 30);
  const bubbleY = fy - (vTier === 3 ? 52 : (vTier === 2 ? 42 : 34));
  const ruptureAt = 0.58;

  ctx.save();

  if (p < ruptureAt) {
    // Act 1: Giant Bubble Formation (fp 0..0.58) -> Sustained Tension Hold (fp 0.58..1.00) before popping
    const fp = p / ruptureAt;
    let swell: number;
    if (fp < 0.58) {
      swell = Math.sin((fp / 0.58) * Math.PI * 0.5);
    } else {
      const hp = (fp - 0.58) / 0.42;
      swell = 1.0 + Math.sin(hp * Math.PI * 2.5) * 0.035 + hp * 0.10;
    }
    const curR = Math.max(4, maxR * swell);
    const wobPhase = fp * 16 + (fp > 0.58 ? (fp - 0.58) * 36 : 0);

    // 1. Ground aqua caustic pool glowing beneath the forming bubble
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(1, 0.42);
    ctx.globalCompositeOperation = "lighter";
    const poolR = maxR * (0.55 + swell * 0.72);
    const pg = ctx.createRadialGradient(0, 0, 3, 0, 0, poolR);
    pg.addColorStop(0, "rgba(207, 250, 254, 0.65)");
    pg.addColorStop(0.55, "rgba(56, 189, 248, 0.32)");
    pg.addColorStop(1, "rgba(14, 165, 233, 0)");
    ctx.globalAlpha = Math.min(1, fp * 1.4) * 0.86;
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, poolR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#7ef9ff";
    ctx.lineWidth = vTier === 3 ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, poolR * 0.76, fp * 3.5, fp * 3.5 + Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();

    // 2. Converging satellite droplets & orbiting mini cel-bubbles feeding the giant sphere
    const feedCount = vTier === 3 ? 8 : (vTier === 2 ? 5 : 3);
    for (let i = 0; i < feedCount; i++) {
      const a = (i * Math.PI * 2) / feedCount + fp * 3.4;
      const dist = maxR * (1.75 - fp * 0.95);
      const sx = fx + Math.cos(a) * dist;
      const sy = bubbleY + Math.sin(a) * dist * 0.78;
      if (i % 2 === 0) {
        drawWaterBubble(ctx, sx, sy, (vTier === 3 ? 8.5 : 6.0) * (1 - fp * 0.32), Math.sin(fp * Math.PI) * 0.94, vTier, fp * 12 + i);
      } else {
        const inwardAng = Math.atan2(bubbleY - sy, fx - sx);
        drawWaterDroplet(ctx, sx, sy, 10 + vTier * 2, 2.8 + vTier * 0.5, inwardAng, Math.sin(fp * Math.PI) * 0.90, "#7ef9ff");
      }
    }

    // 3. The Giant Cel-Shaded Water Bubble itself (strictly IN FRONT of Sage Lin)
    drawWaterBubble(ctx, fx, bubbleY, curR, Math.min(1, fp * 2.2), vTier, wobPhase);

    // 4. Pre-rupture surface-tension white-cyan crack arcs (fp 0.70..1.00)
    if (fp > 0.70) {
      const tp = (fp - 0.70) / 0.30;
      ctx.save();
      ctx.translate(fx, bubbleY);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = tp * 0.92;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = vTier === 3 ? 2.8 : 2.0;
      ctx.lineCap = "round";
      const cracks = vTier === 3 ? 4 : 3;
      for (let c = 0; c < cracks; c++) {
        const ca = -0.8 + c * 1.45;
        ctx.beginPath();
        ctx.arc(0, 0, curR * (0.94 + tp * 0.08), ca, ca + 0.42 * tp);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else {
    // Act 2: Explosive Reference-Matched Bubble Rupture directly from the formed bubble
    const burstP = (p - ruptureAt) / (1 - ruptureAt);
    drawBubbleRuptureShell(ctx, fx, bubbleY, fy, maxR, burstP, vTier, dir);
  }

  ctx.restore();
}


/**
 * v8.49.5 — Faceted Anime Cel-Shaded Stone / Molten-Gold Monolith Spike for Ironwood
 */
function drawCelRockSpike(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tilt: number,
  vTier: CompanionVisualTier,
  alpha: number
): void {
  if (alpha <= 0.02 || h < 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const halfW = w * 0.5;
  ctx.beginPath();
  ctx.moveTo(-halfW, 0);
  ctx.lineTo(-halfW * 0.68, -h * 0.62);
  ctx.lineTo(0, -h);
  ctx.lineTo(halfW * 0.72, -h * 0.56);
  ctx.lineTo(halfW, 0);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-halfW, -h, halfW, 0);
  if (vTier === 3) {
    bodyGrad.addColorStop(0, "#fef08a");
    bodyGrad.addColorStop(0.26, "#78350f");
    bodyGrad.addColorStop(0.65, "#292524");
    bodyGrad.addColorStop(1, "#1c1917");
  } else if (vTier === 2) {
    bodyGrad.addColorStop(0, "#fde68a");
    bodyGrad.addColorStop(0.32, "#92400e");
    bodyGrad.addColorStop(1, "#292524");
  } else {
    bodyGrad.addColorStop(0, "#d6d3d1");
    bodyGrad.addColorStop(0.38, "#78716c");
    bodyGrad.addColorStop(1, "#292524");
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-halfW, 0);
  ctx.lineTo(-halfW * 0.68, -h * 0.62);
  ctx.lineTo(0, -h);
  ctx.lineTo(-halfW * 0.08, -h * 0.45);
  ctx.lineTo(-halfW * 0.22, 0);
  ctx.closePath();
  ctx.fillStyle = vTier === 3 ? "rgba(251, 191, 36, 0.36)" : (vTier === 2 ? "rgba(245, 158, 11, 0.30)" : "rgba(231, 229, 228, 0.24)");
  ctx.fill();

  ctx.strokeStyle = vTier === 3 ? "#f59e0b" : (vTier === 2 ? "#d97706" : "#44403c");
  ctx.lineWidth = vTier === 3 ? 2.1 : 1.6;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-halfW, 0);
  ctx.lineTo(-halfW * 0.68, -h * 0.62);
  ctx.lineTo(0, -h);
  ctx.lineTo(halfW * 0.72, -h * 0.56);
  ctx.lineTo(halfW, 0);
  ctx.stroke();

  if (vTier >= 2) {
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = vTier === 3 ? "#fef9c3" : "#fbbf24";
    ctx.lineWidth = vTier === 3 ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.14, -h * 0.08);
    ctx.lineTo(halfW * 0.10, -h * 0.46);
    ctx.lineTo(0, -h * 0.92);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * v8.49.5 — Ironwood Hit 2: Forged-Gold Bastion Cyclone Ribbon + Orbiting Cel Rock Plates
 */
function drawIronwoodSpinRibbon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  prog: number,
  dir: number,
  vTier: CompanionVisualTier
): void {
  if (prog < 0.12 || prog > 0.92) return;
  const sp = (prog - 0.12) / 0.80;
  const env = Math.sin(sp * Math.PI);
  const rx = (vTier === 3 ? 66 : (vTier === 2 ? 56 : 48));
  const ry = (vTier === 3 ? 28 : (vTier === 2 ? 23 : 19));
  const startA = sp * Math.PI * 3.1 * dir - Math.PI * 0.35;
  const sweep = Math.PI * (1.28 + vTier * 0.16);
  const endA = startA + sweep * dir;
  const acw = dir < 0;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = "round";

  const rockCount = vTier === 3 ? 7 : (vTier === 2 ? 5 : 3);
  for (let i = 0; i < rockCount; i++) {
    const a = endA - i * ((Math.PI * 1.65) / rockCount) * dir;
    if (Math.sin(a) < 0) {
      const rxp = Math.cos(a) * rx * 0.96;
      const ryp = Math.sin(a) * ry * 0.96;
      drawCelRockSpike(ctx, rxp, ryp + 5, 7 + vTier * 1.4, 11 + vTier * 2.5, a * 0.35, vTier, env * 0.78);
    }
  }

  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = env * (vTier === 3 ? 0.62 : 0.48);
  ctx.strokeStyle = vTier >= 2 ? "#f97316" : "#d97706";
  ctx.lineWidth = vTier === 3 ? 13 : (vTier === 2 ? 10 : 7.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, startA, endA, acw);
  ctx.stroke();

  ctx.globalAlpha = env * 0.92;
  ctx.strokeStyle = vTier === 3 ? "#fef08a" : "#fbbf24";
  ctx.lineWidth = vTier === 3 ? 5.4 : (vTier === 2 ? 4.2 : 3.2);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.97, ry * 0.97, 0, startA, endA, acw);
  ctx.stroke();

  ctx.globalAlpha = env * 0.96;
  ctx.strokeStyle = "#fffbeb";
  ctx.lineWidth = vTier === 3 ? 2.4 : 1.7;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.92, ry * 0.92, 0, endA - 0.75 * dir, endA, acw);
  ctx.stroke();

  if (vTier === 3) {
    ctx.globalAlpha = env * 0.72;
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 4, rx * 1.07, ry * 1.05, 0, startA + 0.35 * dir, endA - 0.1 * dir, acw);
    ctx.stroke();
  }

  for (let i = 0; i < rockCount; i++) {
    const a = endA - i * ((Math.PI * 1.65) / rockCount) * dir;
    if (Math.sin(a) >= 0) {
      const rxp = Math.cos(a) * rx * 1.02;
      const ryp = Math.sin(a) * ry * 1.02;
      drawCelRockSpike(ctx, rxp, ryp + 6, 8 + vTier * 1.6, 13 + vTier * 3.0, a * 0.35, vTier, env * 0.96);
    }
  }
  ctx.restore();
}

/**
 * v8.49.5 — Ironwood Hit 3: Monumental Forward Tectonic Shield-Slam (0% hero overlap)
 */
/**
 * Cel-shaded faceted earth boulder / soil clod for Ironwood Hit 3 tectonic eruption.
 */
function drawEarthBoulderClod(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  variant: number,
  alpha: number
): void {
  if (r <= 0.6 || alpha <= 0.01) return;
  const palettes = [
    { dark: "#3b2314", mid: "#6b4226", hi: "#b67c46", outline: "#1c120b" }, // warm loam
    { dark: "#44362a", mid: "#785a3d", hi: "#c49a6c", outline: "#1c140e" }, // ochre clay
    { dark: "#292524", mid: "#57534e", hi: "#a8a29e", outline: "#171412" }, // basalt rock
  ];
  const pal = palettes[variant % palettes.length];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Irregular 6-sided polygonal boulder silhouette
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, r * 0.15);
  ctx.lineTo(-r * 0.55, -r * 0.82);
  ctx.lineTo(r * 0.35, -r * 0.92);
  ctx.lineTo(r * 0.98, -r * 0.18);
  ctx.lineTo(r * 0.62, r * 0.78);
  ctx.lineTo(-r * 0.42, r * 0.88);
  ctx.closePath();
  ctx.fillStyle = pal.mid;
  ctx.fill();

  // Shadow facet (lower-right)
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, r * 0.88);
  ctx.lineTo(r * 0.12, r * 0.02);
  ctx.lineTo(r * 0.98, -r * 0.18);
  ctx.lineTo(r * 0.62, r * 0.78);
  ctx.closePath();
  ctx.fillStyle = pal.dark;
  ctx.fill();

  // Sunlit clay/stone top facet
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.82);
  ctx.lineTo(r * 0.35, -r * 0.92);
  ctx.lineTo(r * 0.12, -r * 0.08);
  ctx.lineTo(-r * 0.78, -r * 0.05);
  ctx.closePath();
  ctx.fillStyle = pal.hi;
  ctx.fill();

  // Crisp cel outline
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, r * 0.15);
  ctx.lineTo(-r * 0.55, -r * 0.82);
  ctx.lineTo(r * 0.35, -r * 0.92);
  ctx.lineTo(r * 0.98, -r * 0.18);
  ctx.lineTo(r * 0.62, r * 0.78);
  ctx.lineTo(-r * 0.42, r * 0.88);
  ctx.closePath();
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = Math.max(1.1, r * 0.18);
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

function drawIronwoodTectonicSlam(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  prog: number,
  vTier: CompanionVisualTier,
  dir = 1
): void {
  if (prog < 0.14 || prog > 0.99) return;
  const p = (prog - 0.14) / 0.85;
  const eruptAt = 0.32;
  const baseR = vTier === 3 ? 64 : (vTier === 2 ? 50 : 38);

  ctx.save();
  if (p < eruptAt) {
    const tp = p / eruptAt;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(1, 0.48);

    // Pre-rupture trembling earth cracks under the hexagonal rune seal
    const r = baseR * (0.55 + tp * 0.45);
    const preCracks = vTier === 3 ? 8 : (vTier === 2 ? 6 : 4);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = tp * 0.82;
    ctx.strokeStyle = "#2b1a10";
    ctx.lineWidth = vTier === 3 ? 3.2 : 2.3;
    ctx.lineCap = "round";
    for (let i = 0; i < preCracks; i++) {
      const a = (i * Math.PI * 2) / preCracks + 0.18;
      const clen = r * (0.42 + tp * 0.52);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a + 0.14) * clen * 0.52, Math.sin(a + 0.14) * clen * 0.52);
      ctx.lineTo(Math.cos(a) * clen, Math.sin(a) * clen);
      ctx.stroke();
    }

    // Golden Bastion Rune Seal telegraph (preserved core design)
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    g.addColorStop(0, "rgba(254, 240, 138, 0.52)");
    g.addColorStop(0.65, "rgba(245, 158, 11, 0.25)");
    g.addColorStop(1, "rgba(180, 83, 9, 0)");
    ctx.globalAlpha = tp * 0.9;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = vTier === 3 ? "#fef08a" : "#fbbf24";
    ctx.lineWidth = vTier === 3 ? 2.8 : 2.0;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + tp * 0.45 * dir;
      const px = Math.cos(a) * r * 0.88;
      const py = Math.sin(a) * r * 0.88;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Trembling gravel pebbles vibrating off the ground before rupture
    const pebCount = vTier === 3 ? 11 : (vTier === 2 ? 8 : 5);
    for (let i = 0; i < pebCount; i++) {
      const a = (i * Math.PI * 2) / pebCount + 0.4;
      const dist = baseR * (0.28 + ((i * 37) % 100) / 170) * (0.65 + tp * 0.35);
      const bounce = Math.abs(Math.sin(tp * Math.PI * (2.5 + (i % 3) * 0.7) + i)) * (4 + tp * 7);
      drawEarthBoulderClod(ctx, fx + Math.cos(a) * dist, fy + Math.sin(a) * dist * 0.46 - bounce, 2.2 + (i % 3) * 0.9, tp * 3 + i, i, tp * 0.9);
    }
  } else {
    const ep = (p - eruptAt) / (1 - eruptAt);
    const fade = ep < 0.72 ? 1 : Math.max(0, (1 - ep) / 0.28);
    const punch = Math.sin(Math.min(1, ep * 2.2) * Math.PI * 0.5);
    const spikeRise = ep < 0.22
      ? Math.sin((ep / 0.22) * Math.PI * 0.5)
      : (ep < 0.76 ? 1.0 : Math.max(0, 1 - (ep - 0.76) / 0.24));

    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(1, 0.48);

    // 1. Rich layered earthen soil crater bed
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = fade * 0.86;
    const bedR = baseR * (0.94 + punch * 0.38);
    const bed = ctx.createRadialGradient(0, 0, 4, 0, 0, bedR);
    bed.addColorStop(0, "rgba(28, 19, 13, 0.96)");
    bed.addColorStop(0.48, "rgba(68, 43, 25, 0.88)");
    bed.addColorStop(0.78, "rgba(120, 73, 38, 0.52)");
    bed.addColorStop(1, "rgba(68, 43, 25, 0)");
    ctx.fillStyle = bed;
    ctx.beginPath();
    ctx.arc(0, 0, bedR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Terracotta earthen outer dust shockwave ring
    ctx.globalAlpha = fade * 0.62 * (1 - ep * 0.55);
    ctx.strokeStyle = "#b67c46";
    ctx.lineWidth = (vTier === 3 ? 6.5 : 4.8) * (1 - ep * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, baseR * (0.62 + ep * 1.12), 0, Math.PI * 2);
    ctx.stroke();

    // 3. Preserved golden/molten tectonic core glow
    ctx.globalCompositeOperation = "lighter";
    const cGlow = ctx.createRadialGradient(0, 0, 3, 0, 0, baseR * (0.72 + ep * 0.48));
    if (vTier === 3) {
      cGlow.addColorStop(0, "rgba(255, 251, 235, 0.92)");
      cGlow.addColorStop(0.32, "rgba(251, 191, 36, 0.62)");
      cGlow.addColorStop(0.68, "rgba(234, 88, 12, 0.32)");
      cGlow.addColorStop(1, "rgba(180, 83, 9, 0)");
    } else if (vTier === 2) {
      cGlow.addColorStop(0, "rgba(254, 240, 138, 0.78)");
      cGlow.addColorStop(0.45, "rgba(249, 115, 22, 0.42)");
      cGlow.addColorStop(1, "rgba(245, 158, 11, 0)");
    } else {
      cGlow.addColorStop(0, "rgba(253, 224, 71, 0.58)");
      cGlow.addColorStop(1, "rgba(217, 119, 6, 0)");
    }
    ctx.globalAlpha = fade;
    ctx.fillStyle = cGlow;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * (0.72 + ep * 0.48), 0, Math.PI * 2);
    ctx.fill();

    // 4. Preserved expanding golden/emerald shockwave rings
    const ringCount = vTier === 3 ? 3 : 2;
    for (let ri = 0; ri < ringCount; ri++) {
      const rr = baseR * (0.48 + ep * (0.85 + ri * 0.24));
      ctx.globalAlpha = fade * (0.92 - ri * 0.22);
      ctx.strokeStyle = ri === 0 ? "#fef08a" : (ri === 2 ? "#34d399" : "#f97316");
      ctx.lineWidth = (vTier === 3 ? 4.4 : 3.2) - ri * 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Preserved jagged radial fissures (with dark earth trench outline + glowing core)
    const cracks = vTier === 3 ? 8 : (vTier === 2 ? 6 : 4);
    for (let ci = 0; ci < cracks; ci++) {
      const ang = (ci * Math.PI * 2) / cracks + 0.18;
      const len = baseR * (0.76 + punch * 0.50) * (ci % 2 === 0 ? 1.0 : 0.78);
      const midA = ang + (ci % 2 === 0 ? 0.15 : -0.15);
      const x1 = Math.cos(midA) * len * 0.52;
      const y1 = Math.sin(midA) * len * 0.52;
      const x2 = Math.cos(ang) * len;
      const y2 = Math.sin(ang) * len;

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = fade * 0.88;
      ctx.strokeStyle = "#1c120b";
      ctx.lineWidth = vTier === 3 ? 8.4 : (vTier === 2 ? 6.4 : 4.8);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = fade * 0.82;
      ctx.strokeStyle = vTier >= 2 ? "#ea580c" : "#b45309";
      ctx.lineWidth = vTier === 3 ? 5.8 : (vTier === 2 ? 4.4 : 3.2);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.globalAlpha = fade * 0.96;
      ctx.strokeStyle = vTier === 3 ? "#fffbeb" : "#fef08a";
      ctx.lineWidth = vTier === 3 ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();

    // 6. Upturned Cel-Shaded Earthen Turf / Crust Plates rimming the crater
    const plateCount = vTier === 3 ? 10 : (vTier === 2 ? 8 : 6);
    for (let pi = 0; pi < plateCount; pi++) {
      const a = (pi * Math.PI * 2) / plateCount + 0.25;
      const pr = baseR * (0.68 + punch * 0.24);
      const px = fx + Math.cos(a) * pr;
      const py = fy + Math.sin(a) * pr * 0.48;
      const pw = (vTier === 3 ? 15 : (vTier === 2 ? 12.5 : 10)) * (0.85 + (pi % 2) * 0.25);
      const ph = (vTier === 3 ? 10.5 : 8.5) * spikeRise;
      const tilt = Math.cos(a) * 0.42;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(tilt);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = fade * 0.94;
      // Earth crust body
      ctx.beginPath();
      ctx.moveTo(-pw * 0.62, 2);
      ctx.lineTo(-pw * 0.42, -ph);
      ctx.lineTo(pw * 0.48, -ph * 0.85);
      ctx.lineTo(pw * 0.68, 2);
      ctx.closePath();
      ctx.fillStyle = pi % 2 === 0 ? "#6b4226" : "#5c3a21";
      ctx.fill();
      // Sunlit terracotta/moss upper lip
      ctx.beginPath();
      ctx.moveTo(-pw * 0.42, -ph);
      ctx.lineTo(pw * 0.48, -ph * 0.85);
      ctx.lineTo(pw * 0.34, -ph * 0.46);
      ctx.lineTo(-pw * 0.32, -ph * 0.56);
      ctx.closePath();
      ctx.fillStyle = (vTier >= 2 && pi % 3 === 0) ? "#4d7c4f" : "#b67c46";
      ctx.fill();
      ctx.strokeStyle = "#1c120b";
      ctx.lineWidth = 1.6;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    }

    // 7. Billowing Ochre-Clay Earth Dust Plumes rolling out from crater base (behind spikes)
    const puffCount = vTier === 3 ? 10 : (vTier === 2 ? 7 : 5);
    for (let di = 0; di < puffCount; di++) {
      const a = (di * Math.PI * 2) / puffCount + 0.12;
      const spread = baseR * (0.34 + ep * 0.92);
      const px = fx + Math.cos(a) * spread;
      const py = fy + Math.sin(a) * spread * 0.44 - ep * (14 + (di % 3) * 5);
      const pr = (vTier === 3 ? 17 : (vTier === 2 ? 14 : 11)) * (0.55 + ep * 0.85);
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = fade * (1 - ep * 0.62) * 0.58;
      const dg = ctx.createRadialGradient(px - pr * 0.2, py - pr * 0.2, 2, px, py, pr);
      dg.addColorStop(0, "#e6c9a2");
      dg.addColorStop(0.55, "#b6885a");
      dg.addColorStop(1, "rgba(107, 66, 38, 0)");
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Preserved Fan of Cel-Shaded Basalt & Gold-Veined Monolith Spikes
    const spikes = vTier === 3
      ? [
          { dx: -44, dy: 6, w: 14, h: 48, tilt: -0.32 },
          { dx: -28, dy: -4, w: 17, h: 72, tilt: -0.18 },
          { dx: -10, dy: -8, w: 20, h: 92, tilt: -0.06 },
          { dx: 8, dy: -6, w: 22, h: 102, tilt: 0.04 },
          { dx: 26, dy: -2, w: 18, h: 78, tilt: 0.16 },
          { dx: 42, dy: 6, w: 15, h: 56, tilt: 0.28 },
          { dx: 54, dy: 12, w: 12, h: 38, tilt: 0.38 },
        ]
      : (vTier === 2
        ? [
            { dx: -30, dy: 4, w: 13, h: 44, tilt: -0.26 },
            { dx: -14, dy: -4, w: 16, h: 64, tilt: -0.10 },
            { dx: 4, dy: -6, w: 18, h: 76, tilt: 0.03 },
            { dx: 22, dy: -2, w: 15, h: 58, tilt: 0.14 },
            { dx: 36, dy: 6, w: 12, h: 40, tilt: 0.26 },
          ]
        : [
            { dx: -20, dy: 4, w: 12, h: 38, tilt: -0.22 },
            { dx: 0, dy: -4, w: 16, h: 56, tilt: 0.02 },
            { dx: 20, dy: 4, w: 12, h: 36, tilt: 0.22 },
          ]);

    for (const sp of spikes) {
      drawCelRockSpike(ctx, fx + sp.dx * dir, fy + sp.dy, sp.w, sp.h * spikeRise, sp.tilt * dir, vTier, fade);
    }

    // 9. Heaved Earthen Soil Mound & Ironwood Root-Vine Accents anchoring the monolith bases
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = fade * 0.94;
    const moundW = baseR * 0.78;
    const moundH = (vTier === 3 ? 16 : (vTier === 2 ? 13 : 10)) * spikeRise;
    ctx.beginPath();
    ctx.moveTo(fx - moundW, fy + 8);
    ctx.quadraticCurveTo(fx - moundW * 0.45, fy - moundH * 1.1, fx, fy - moundH * 0.75);
    ctx.quadraticCurveTo(fx + moundW * 0.45, fy - moundH * 1.05, fx + moundW, fy + 8);
    ctx.quadraticCurveTo(fx, fy + 16, fx - moundW, fy + 8);
    ctx.closePath();
    const mg = ctx.createLinearGradient(fx, fy - moundH, fx, fy + 14);
    mg.addColorStop(0, "#8c5a34");
    mg.addColorStop(0.55, "#593720");
    mg.addColorStop(1, "#2b1a10");
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.strokeStyle = "#1c120b";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Organic woody-earth & moss-emerald Ironwood roots gripping the lower monoliths
    const rootCount = vTier === 3 ? 6 : (vTier === 2 ? 4 : 2);
    for (let ri = 0; ri < rootCount; ri++) {
      const side = ri % 2 === 0 ? -1 : 1;
      const spreadX = (14 + Math.floor(ri / 2) * 14) * side * dir;
      const rootH = (18 + (ri % 3) * 10) * spikeRise;
      ctx.beginPath();
      ctx.moveTo(fx + spreadX * 1.25, fy + 9);
      ctx.bezierCurveTo(
        fx + spreadX * 0.85, fy - rootH * 0.35,
        fx + spreadX * 0.32, fy - rootH * 0.65,
        fx + spreadX * 0.52, fy - rootH
      );
      ctx.strokeStyle = "#3b2314";
      ctx.lineWidth = vTier === 3 ? 4.2 : 3.2;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.strokeStyle = vTier >= 2 ? "#4ade80" : "#65a30d";
      ctx.lineWidth = vTier === 3 ? 1.8 : 1.3;
      ctx.globalAlpha = fade * (vTier === 3 ? 0.86 : 0.68);
      ctx.stroke();
      ctx.globalAlpha = fade * 0.94;
    }
    ctx.restore();

    // 10. Impact flash starburst (preserved)
    if (ep < 0.30) {
      const fp = 1 - ep / 0.30;
      drawStarburst(ctx, fx, fy - 10, baseR * 0.82 * fp, baseR * 0.18 * fp, vTier === 3 ? 8 : 6, ep * 1.4, "#fffbeb", fp * 0.92);
    }

    // 11. Tumbling Cel-Shaded Earth Boulders, Soil Clods & Ground-Bounce Pebbles
    const boulderCount = vTier === 3 ? 14 : (vTier === 2 ? 10 : 7);
    for (let i = 0; i < boulderCount; i++) {
      const frac = i / Math.max(1, boulderCount - 1);
      const a = -Math.PI * 0.88 + frac * Math.PI * 0.76;
      const vx = Math.cos(a) * (46 + (i % 3) * 22) * (vTier === 3 ? 1.24 : 1.0);
      const vy = -Math.abs(Math.sin(a)) * (72 + (i % 2) * 28) * (vTier === 3 ? 1.22 : 1.0);
      const dx = fx + vx * ep;
      const rawDy = fy - 4 + vy * ep + 118 * ep * ep;
      const floorY = fy + 6 + (i % 3) * 4;
      // Clean single ground bounce when clod hits floor
      const dy = rawDy > floorY ? floorY - Math.min(10, (rawDy - floorY) * 0.35) : rawDy;
      const sz = (vTier === 3 ? 6.4 : (vTier === 2 ? 5.2 : 4.2)) * (0.72 + (i % 3) * 0.20) * (1 - ep * 0.25);
      drawEarthBoulderClod(ctx, dx, dy, sz, ep * (5.5 + (i % 3)) * (i % 2 === 0 ? 1 : -1), i, fade * 0.95);
    }

    // Warm earth-ember motes on T2/T3
    if (vTier >= 2) {
      const emberCount = vTier === 3 ? 10 : 6;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let ei = 0; ei < emberCount; ei++) {
        const ea = -Math.PI * 0.84 + (ei / Math.max(1, emberCount - 1)) * Math.PI * 0.68;
        const ex = fx + Math.cos(ea) * (36 + (ei % 3) * 18) * ep;
        const ey = fy - 12 - Math.abs(Math.sin(ea)) * (62 + (ei % 2) * 24) * ep + 44 * ep * ep;
        ctx.globalAlpha = fade * (0.85 - ep * 0.4);
        ctx.fillStyle = ei % 3 === 0 ? "#fef08a" : (vTier === 3 && ei % 3 === 1 ? "#6ee7b7" : "#fb923c");
        ctx.beginPath();
        ctx.arc(ex, ey, vTier === 3 ? 3.0 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}


/**
 * Draws a crisp anime cel-shaded tapered sun-petal with dark crimson-amber contour,
 * luminous gradient body, and white-gold inner vein.
 */
function drawCelSunPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  ang: number,
  alpha: number,
  fillMain: string,
  fillCore: string,
  rimColor: string
): void {
  if (alpha <= 0.02 || len <= 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.28, -wid, len * 0.78, -wid * 0.72, len, 0);
  ctx.bezierCurveTo(len * 0.78, wid * 0.72, len * 0.28, wid, 0, 0);
  ctx.closePath();
  ctx.fillStyle = fillMain;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, wid * 0.20);
  ctx.strokeStyle = rimColor;
  ctx.stroke();

  // Inner luminous petal core
  ctx.beginPath();
  ctx.moveTo(len * 0.14, 0);
  ctx.bezierCurveTo(len * 0.34, -wid * 0.46, len * 0.72, -wid * 0.32, len * 0.86, 0);
  ctx.bezierCurveTo(len * 0.72, wid * 0.32, len * 0.34, wid * 0.46, len * 0.14, 0);
  ctx.closePath();
  ctx.fillStyle = fillCore;
  ctx.fill();

  // Crisp center light vein
  ctx.strokeStyle = "#fffbeb";
  ctx.lineWidth = Math.max(0.9, wid * 0.11);
  ctx.beginPath();
  ctx.moveTo(len * 0.18, 0);
  ctx.lineTo(len * 0.80, 0);
  ctx.stroke();
  ctx.restore();
}

/**
 * Sunpetal Hit 1 (v8.49.7): Crisp Cel-Shaded Bow-Muzzle Ring, High-Velocity Piercing
 * Sun-Arrow Streak(s), Helical Petal Trails, and Forward Diamond-Petal Pop (0% overlap).
 */
function drawSunpetalHit1Shot(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  fwdX: number,
  fwdY: number,
  dir: number,
  p: number,
  vTier: CompanionVisualTier
): void {
  if (p < 0.18 || p > 0.90) return;
  const sp = (p - 0.18) / 0.72;
  const sFade = Math.sin(sp * Math.PI);
  const tierScale = vTier === 3 ? 1.24 : (vTier === 2 ? 1.10 : 1.0);
  const muzzleX = baseX + dir * 52;
  const muzzleY = baseY - 12;
  const endX = fwdX + dir * (vTier === 3 ? 112 : (vTier === 2 ? 96 : 82));
  const endY = fwdY - 6;

  const mainCol = vTier === 3 ? "#fb7185" : (vTier === 2 ? "#f43f5e" : "#f59e0b");
  const coreCol = vTier === 3 ? "#fef08a" : (vTier === 2 ? "#fde047" : "#fef08a");
  const rimCol = vTier === 3 ? "#881337" : (vTier === 2 ? "#9f1239" : "#92400e");

  // 1. Tilted solar bow-string muzzle ring & starburst strictly ahead of Sunpetal
  const muzzleAlpha = sp < 0.55 ? Math.sin((sp / 0.55) * Math.PI) : 0;
  if (muzzleAlpha > 0.03) {
    ctx.save();
    ctx.translate(muzzleX, muzzleY);
    ctx.scale(0.42, 1.0);
    ctx.globalAlpha = muzzleAlpha * 0.88;
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = vTier === 3 ? 4.2 : 3.0;
    ctx.beginPath();
    ctx.arc(0, 0, (14 + sp * 22) * tierScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "#fffbeb";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, (12 + sp * 18) * tierScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const arm = (14 + sp * 10) * tierScale;
    drawStarburst(ctx, muzzleX, muzzleY, arm * 1.15, arm * 0.22, vTier === 3 ? 8 : (vTier === 2 ? 6 : 4), sp * 0.8, mainCol, muzzleAlpha * 0.90);
    drawStarburst(ctx, muzzleX, muzzleY, arm * 0.65, arm * 0.14, 4, 0, "#fffbeb", muzzleAlpha);
  }

  // 2. High-velocity piercing cel-shaded solar arrow(s) darting cleanly forward
  const travelT = Math.min(1, sp / 0.56);
  const arrowCount = vTier === 3 ? 3 : (vTier === 2 ? 2 : 1);
  for (let ai = 0; ai < arrowCount; ai++) {
    const spreadY = arrowCount === 1 ? 0 : (ai - (arrowCount - 1) / 2) * (vTier === 3 ? 13 : 11);
    const tipX = muzzleX + (endX - muzzleX) * travelT;
    const tipY = muzzleY + (endY - muzzleY) * travelT + spreadY * travelT;
    const tailLen = (44 + (1 - Math.abs(travelT - 0.5)) * 28) * tierScale;
    const tailX = tipX - dir * tailLen;
    const tailY = tipY - spreadY * 0.22;

    // Helical petal-light trail ribbon behind each arrow
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = sFade * (ai === 0 || arrowCount === 1 ? 0.90 : 0.72);
    ctx.strokeStyle = ai % 2 === 1 ? "#fb7185" : coreCol;
    ctx.lineWidth = vTier === 3 ? 3.2 : (vTier === 2 ? 2.6 : 2.1);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let s = 0; s <= 8; s++) {
      const u = s / 8;
      const rx = tailX + (tipX - tailX) * u;
      const ry = tailY + (tipY - tailY) * u + Math.sin(u * Math.PI * 2.4 + sp * 10 + ai * 2) * (3.2 * (1 - u));
      if (s === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Crisp cel-shaded tapered arrow dart head
    const arrowPop = sp > 0.58 ? Math.max(0, 1 - (sp - 0.58) / 0.18) : 1;
    if (arrowPop > 0.04) {
      const ang = Math.atan2(tipY - tailY, tipX - tailX);
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.translate(tipX, tipY);
      ctx.rotate(ang);
      ctx.globalAlpha = sFade * arrowPop * 0.98;
      const hLen = (24 + vTier * 4);
      const hWid = (5.4 + vTier * 1.1);
      ctx.beginPath();
      ctx.moveTo(hLen * 0.45, 0);
      ctx.lineTo(-hLen * 0.55, -hWid);
      ctx.lineTo(-hLen * 0.30, 0);
      ctx.lineTo(-hLen * 0.55, hWid);
      ctx.closePath();
      ctx.fillStyle = ai % 2 === 1 ? "#fb7185" : coreCol;
      ctx.fill();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // White-hot needle core
      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.moveTo(hLen * 0.36, 0);
      ctx.lineTo(-hLen * 0.28, -hWid * 0.36);
      ctx.lineTo(-hLen * 0.28, hWid * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. Forward impact diamond-petal burst strictly ahead of Sunpetal
  if (sp >= 0.46) {
    const popP = (sp - 0.46) / 0.54;
    const popFade = Math.sin(popP * Math.PI);
    const popR = (16 + popP * 26) * tierScale;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = popFade * 0.86;
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = vTier === 3 ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.arc(endX, endY, popR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawStarburst(ctx, endX, endY, popR * 0.92, popR * 0.18, vTier === 3 ? 8 : 4, popP * 0.5, coreCol, popFade * 0.92);
    drawStarburst(ctx, endX, endY, popR * 0.52, popR * 0.12, 4, 0, "#fffbeb", popFade);

    const petals = vTier === 3 ? 8 : (vTier === 2 ? 5 : 3);
    for (let pi = 0; pi < petals; pi++) {
      const a = (pi / petals) * Math.PI * 2 + popP * 0.7;
      const dist = (10 + popP * 32) * tierScale;
      drawCelSunPetal(
        ctx,
        endX + Math.cos(a) * dist,
        endY + Math.sin(a) * dist * 0.72,
        10 + vTier * 2.5,
        3.6 + vTier * 0.6,
        a,
        popFade * 0.94,
        pi % 2 === 0 ? mainCol : "#f59e0b",
        coreCol,
        rimCol
      );
    }
  }
}

/**
 * Sunpetal Hit 2 (v8.49.7): Depth-Sorted 360° Acrobatic Paper-Turn Solar-Blossom Ribbon,
 * Orbiting Cel-Shaded Sun-Petals, Razor-Edge Sparkle Halo, and Forward Snap-Shot Chevron.
 */
function drawSunpetalPaperTurnRibbon(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  dir: number,
  p: number,
  vTier: CompanionVisualTier
): void {
  if (p < 0.10 || p > 0.92) return;
  const sp = (p - 0.10) / 0.82;
  const fade = Math.sin(sp * Math.PI);
  const theta = sp * Math.PI * 2;
  const tierScale = vTier === 3 ? 1.22 : (vTier === 2 ? 1.10 : 1.0);
  const rx = (46 + vTier * 5) * tierScale;
  const ry = (18 + vTier * 2.2) * tierScale;
  const cy = baseY - 18 - Math.sin(sp * Math.PI) * 18;

  const ribbonPrimary = vTier === 3 ? "#fb7185" : (vTier === 2 ? "#f43f5e" : "#f59e0b");
  const ribbonGold = vTier === 3 ? "#fef08a" : "#fde047";
  const rimCol = vTier === 3 ? "#881337" : (vTier === 2 ? "#9f1239" : "#92400e");

  ctx.save();
  // 1. Razor-edge golden-rose vertical flare at 90° and 270°
  const edgeStrength = Math.pow(Math.abs(Math.sin(theta)), 3);
  if (edgeStrength > 0.22) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = fade * edgeStrength * 0.68;
    const grad = ctx.createRadialGradient(baseX, cy, 2, baseX, cy, 34 * tierScale);
    grad.addColorStop(0, "#fffbeb");
    grad.addColorStop(0.45, ribbonGold);
    grad.addColorStop(1, "rgba(251, 113, 133, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(baseX, cy, 13 * tierScale, 36 * tierScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Depth-sorted wrapping solar-blossom crescent ribbon
  const headAng = (dir > 0 ? 0 : Math.PI) + theta * dir;
  const sweep = Math.PI * (vTier === 3 ? 1.65 : (vTier === 2 ? 1.45 : 1.25));
  const segs = 24;
  for (let pass = 0; pass < 2; pass++) {
    ctx.save();
    ctx.globalCompositeOperation = pass === 0 ? "source-over" : "lighter";
    ctx.lineCap = "round";
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs;
      const u1 = (i + 1) / segs;
      const a0 = headAng - u0 * sweep * dir;
      const a1 = headAng - u1 * sweep * dir;
      const taper = (1 - u0) * fade;
      ctx.globalAlpha = taper * (pass === 0 ? 0.72 : 0.94);
      ctx.strokeStyle = pass === 0 ? ribbonPrimary : (i % 2 === 0 ? ribbonGold : "#fffbeb");
      ctx.lineWidth = (pass === 0 ? (7.5 + vTier * 1.8) : (3.0 + vTier * 0.8)) * (0.28 + (1 - u0) * 0.85);
      ctx.beginPath();
      ctx.moveTo(baseX + Math.cos(a0) * rx, cy + Math.sin(a0) * ry);
      ctx.lineTo(baseX + Math.cos(a1) * rx, cy + Math.sin(a1) * ry);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Secondary counter-braided phoenix thread on T2/T3
  if (vTier >= 2) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = fade * 0.78;
    ctx.strokeStyle = vTier === 3 ? "#bae6fd" : "#fda4af";
    ctx.lineWidth = vTier === 3 ? 2.4 : 1.8;
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      const a = headAng + Math.PI - u * Math.PI * 1.15 * dir;
      const px = baseX + Math.cos(a) * (rx * 0.86);
      const py = cy + Math.sin(a) * (ry * 0.86) + Math.sin(u * Math.PI * 3) * 3;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 3. Orbiting cel-shaded sun-petals spiraling around the vault-spin
  const petalCount = vTier === 3 ? 10 : (vTier === 2 ? 7 : 4);
  for (let pi = 0; pi < petalCount; pi++) {
    const a = headAng - (pi / petalCount) * Math.PI * 1.85 * dir;
    const radScale = 0.92 + (pi % 3) * 0.14 + sp * 0.16;
    const px = baseX + Math.cos(a) * rx * radScale;
    const py = cy + Math.sin(a) * ry * radScale - (pi % 2) * 5;
    drawCelSunPetal(
      ctx,
      px,
      py,
      (11 + vTier * 2.2) * (0.85 + (pi % 2) * 0.25),
      3.8 + vTier * 0.65,
      a + dir * Math.PI * 0.48,
      fade * 0.94,
      pi % 2 === 0 ? ribbonPrimary : "#f59e0b",
      ribbonGold,
      rimCol
    );
  }

  // 4. Crisp forward snap-shot chevron flash as she exits the 180°->270° flip
  if (sp >= 0.42 && sp <= 0.92) {
    const snapP = (sp - 0.42) / 0.50;
    const snapFade = Math.sin(snapP * Math.PI);
    const fx = baseX + dir * (60 + snapP * 44);
    const fy = baseY - 12;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = snapFade * 0.92;
    ctx.strokeStyle = ribbonGold;
    ctx.lineWidth = vTier === 3 ? 3.8 : 2.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(fx - dir * 14, fy - 14 * tierScale);
    ctx.lineTo(fx + dir * 12, fy);
    ctx.lineTo(fx - dir * 14, fy + 14 * tierScale);
    ctx.stroke();
    ctx.restore();
    drawStarburst(ctx, fx + dir * 12, fy, (13 + vTier * 3), 3.0, 4, snapP, "#fffbeb", snapFade);
  }
  ctx.restore();
}

/**
 * Deterministic 4-level midpoint-displacement jagged polyline for Sunpetal's
 * Crimson-Red & Solar-Gold Thunderbolts.
 */
function buildCrimsonLightningPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  jitter: number,
  seed: number,
  depth = 4
): Array<{ x: number; y: number }> {
  let pts: Array<{ x: number; y: number }> = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];
  let amp = jitter;
  for (let d = 0; d < depth; d++) {
    const next: Array<{ x: number; y: number }> = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const h = Math.sin((seed + d * 19.37 + i * 7.13) * 12.9898) * 43758.5453;
      const rnd = (h - Math.floor(h)) * 2 - 1;
      next.push({ x: mx + nx * rnd * amp, y: my + ny * rnd * amp });
      next.push(b);
    }
    pts = next;
    amp *= 0.54;
  }
  return pts;
}

/**
 * Draws a single 4-layer optical additive Crimson-Red & Solar-Gold Thunderbolt
 * with tapered trunk and crinkled 2-level dendritic capillary veins.
 */
function drawSunpetalCrimsonThunderBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  alpha: number,
  seed: number,
  headFrac: number,
  tailFrac: number,
  vTier: CompanionVisualTier
): void {
  if (alpha <= 0.02 || headFrac <= tailFrac) return;
  const pts = buildCrimsonLightningPath(x1, y1, x2, y2, 16 + vTier * 4, seed, 4);
  const n = pts.length - 1;
  const startIdx = Math.max(0, Math.floor(tailFrac * n));
  const endIdx = Math.min(n, Math.ceil(headFrac * n));
  if (endIdx <= startIdx) return;

  const layers: Array<{ color: string; widthMult: number; alphaMult: number }> = [
    { color: "#b91c1c", widthMult: 4.4, alphaMult: 0.28 },
    { color: "#ef4444", widthMult: 2.4, alphaMult: 0.62 },
    { color: vTier === 3 ? "#fb7185" : "#f97316", widthMult: 1.35, alphaMult: 0.85 },
    { color: "#fffbeb", widthMult: 0.58, alphaMult: 1.0 },
  ];

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const lay of layers) {
    ctx.strokeStyle = lay.color;
    for (let i = startIdx; i < endIdx; i++) {
      const u = i / Math.max(1, n);
      const taper = 1.18 - u * 0.62;
      ctx.globalAlpha = alpha * lay.alphaMult;
      ctx.lineWidth = Math.max(0.8, thickness * lay.widthMult * taper);
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
      ctx.stroke();
    }
  }

  // Crinkled dendritic crimson-gold capillary side-branches
  const branchCount = vTier === 3 ? 4 : (vTier === 2 ? 3 : 2);
  for (let bi = 0; bi < branchCount; bi++) {
    const frac = 0.22 + (bi / branchCount) * 0.58;
    const bIdx = Math.floor(frac * n);
    if (bIdx < startIdx || bIdx >= endIdx) continue;
    const origin = pts[bIdx];
    const side = bi % 2 === 0 ? 1 : -1;
    const bLen = (24 + vTier * 9) * (1 - frac * 0.35);
    const bx = origin.x + side * bLen * (0.72 + (bi % 3) * 0.14);
    const by = origin.y + bLen * 0.82;
    const bPts = buildCrimsonLightningPath(origin.x, origin.y, bx, by, 7, seed + bi * 31.7, 2);

    ctx.strokeStyle = "#f43f5e";
    ctx.globalAlpha = alpha * 0.78;
    ctx.lineWidth = Math.max(1.2, thickness * 0.85);
    ctx.beginPath();
    bPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    ctx.strokeStyle = "#fef08a";
    ctx.globalAlpha = alpha * 0.92;
    ctx.lineWidth = Math.max(0.7, thickness * 0.34);
    ctx.beginPath();
    bPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a crisp cel-shaded Crimson-Red Piercing Arrow Dart with helical
 * red-gold ribbon tail (modeled directly on Sunpetal's iconic piercing shot).
 */
function drawSunpetalRainingRedArrow(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  travelT: number,
  alpha: number,
  vTier: CompanionVisualTier,
  seed: number
): void {
  if (alpha <= 0.02 || travelT <= 0 || travelT >= 1.02) return;
  const clampedT = Math.min(1, travelT);
  const tipX = startX + (targetX - startX) * clampedT;
  const tipY = startY + (targetY - startY) * clampedT;
  const dx = targetX - startX;
  const dy = targetY - startY;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;
  const tailLen = (48 + vTier * 12) * Math.min(1, clampedT * 2.4);
  const tailX = tipX - ux * tailLen;
  const tailY = tipY - uy * tailLen;

  // 1. Helical crimson-gold light ribbon tail
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha * 0.88;
  ctx.strokeStyle = seed % 2 === 0 ? "#ef4444" : "#f43f5e";
  ctx.lineWidth = vTier === 3 ? 3.4 : (vTier === 2 ? 2.8 : 2.2);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let s = 0; s <= 7; s++) {
    const u = s / 7;
    const wave = Math.sin(u * Math.PI * 2.2 + seed * 3.1 + clampedT * 9) * (2.6 * (1 - u));
    const rx = tailX + (tipX - tailX) * u + nx * wave;
    const ry = tailY + (tipY - tailY) * u + ny * wave;
    if (s === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.stroke();

  ctx.strokeStyle = "#fde047";
  ctx.globalAlpha = alpha * 0.72;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(tailX + ux * tailLen * 0.35, tailY + uy * tailLen * 0.35);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.restore();

  // 2. Crisp cel-shaded tapered crimson arrow dart head
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(ang);
  ctx.globalAlpha = alpha * 0.98;
  const hLen = 26 + vTier * 5;
  const hWid = 5.8 + vTier * 1.1;
  ctx.beginPath();
  ctx.moveTo(hLen * 0.48, 0);
  ctx.lineTo(-hLen * 0.54, -hWid);
  ctx.lineTo(-hLen * 0.28, 0);
  ctx.lineTo(-hLen * 0.54, hWid);
  ctx.closePath();
  ctx.fillStyle = seed % 3 === 0 ? "#dc2626" : "#f43f5e";
  ctx.fill();
  ctx.strokeStyle = "#7f1d1d";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // White-hot needle core
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.moveTo(hLen * 0.38, 0);
  ctx.lineTo(-hLen * 0.26, -hWid * 0.36);
  ctx.lineTo(-hLen * 0.26, hWid * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Sunpetal Hit 3 (v8.49.8): Grand Crimson Arrow-Rain & Red-Gold Thunderstorm Finisher (0% overlap).
 * Act 1 (0.04..0.72): Crimson Storm Sky Portal + Staggered Downpour of Crisp Cel-Shaded Red Arrow Darts
 *                     (8 / 13 / 20 across T1-T3) + 4-Level Fractal Red-Gold Sky Thunderbolts (2 / 3 / 5).
 * Act 2 (0.32..1.00): Multi-Point Diamond-Petal Arrow Impact Pops, Branching Crimson-Gold Floor Electricity
 *                     Sparks, Concentric Scarlet-Gold Shockwaves & Blooming Crimson Sun-Lotus Crown.
 */
function drawSunpetalSolarBloomFinisher(
  ctx: CanvasRenderingContext2D,
  fwdX: number,
  groundY: number,
  p: number,
  vTier: CompanionVisualTier,
  dir: number
): void {
  if (p < 0.04 || p > 0.99) return;
  const tierScale = vTier === 3 ? 1.28 : (vTier === 2 ? 1.12 : 1.0);
  const mainCol = vTier === 3 ? "#ef4444" : (vTier === 2 ? "#f43f5e" : "#dc2626");
  const goldCol = vTier === 3 ? "#fef08a" : "#fde047";
  const rimCol = "#7f1d1d";
  const skyY = groundY - (205 + vTier * 22);

  ctx.save();
  // --- 1. Crimson-Scarlet Storm Cloud Portal & Ground Lock-On Sigil ---
  const stormFade = p < 0.14 ? p / 0.14 : (p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.21) : 1);
  if (stormFade > 0.02) {
    // Ground Crimson-Gold Kill-Zone Sigil strictly ahead of Sunpetal
    const zoneR = (54 + vTier * 14) * (p < 0.30 ? 0.82 + (p / 0.30) * 0.18 : 1.0);
    ctx.save();
    ctx.translate(fwdX, groundY);
    ctx.scale(1, 0.44);
    ctx.globalAlpha = stormFade * 0.78;
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = vTier === 3 ? 3.2 : 2.3;
    ctx.beginPath();
    ctx.arc(0, 0, zoneR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = goldCol;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, zoneR * 0.70, p * 5, p * 5 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Brooding Crimson-Gold Storm Cloud Portal directly above fwdX
    ctx.save();
    ctx.translate(fwdX, skyY);
    ctx.scale(1, 0.38);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = stormFade * 0.92;
    const cloudR = (68 + vTier * 22);
    const pGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, cloudR);
    pGrad.addColorStop(0, "#fffbeb");
    pGrad.addColorStop(0.32, "#f43f5e");
    pGrad.addColorStop(0.68, "rgba(220, 38, 38, 0.52)");
    pGrad.addColorStop(1, "rgba(185, 28, 28, 0)");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, 0, cloudR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = goldCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, cloudR * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // --- 2. Grand Staggered Downpour of Crisp Cel-Shaded Red Arrow Darts (8 / 13 / 20) ---
  const arrowCount = vTier === 3 ? 20 : (vTier === 2 ? 13 : 8);
  const spreadSpan = vTier === 3 ? 98 : (vTier === 2 ? 74 : 54);
  for (let ai = 0; ai < arrowCount; ai++) {
    const wave = ai % (vTier === 1 ? 2 : 3);
    const launchP = 0.05 + wave * 0.11 + ((ai * 37) % 11) * 0.012;
    const flightDur = 0.34;
    const localT = (p - launchP) / flightDur;

    // Keep horizontal offset biased away from Sunpetal so 0% sprite overlap
    const normX = (ai / (arrowCount - 1)) * 2 - 1;
    const jitterX = Math.sin(ai * 4.7) * 9;
    const targetX = fwdX + Math.max(-spreadSpan * 0.58, normX * spreadSpan * 0.85 + jitterX) * dir;
    const targetY = groundY + Math.cos(ai * 3.1) * (12 + vTier * 3);
    const startX = targetX - dir * (28 + (ai % 3) * 10);
    const startY = skyY - (ai % 4) * 12;

    if (localT > 0 && localT < 1.0) {
      drawSunpetalRainingRedArrow(ctx, startX, startY, targetX, targetY, localT, 0.96, vTier, ai + 1);
    }

    // Individual crimson diamond-petal impact pop right when each raining arrow hits the ground
    const popStart = launchP + flightDur * 0.88;
    const popDur = 0.24;
    if (p >= popStart && p <= popStart + popDur) {
      const popP = (p - popStart) / popDur;
      const popFade = Math.sin(popP * Math.PI);
      const popR = (10 + popP * 16) * (ai % 3 === 0 ? 1.18 : 0.85) * tierScale;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = popFade * 0.88;
      ctx.strokeStyle = ai % 2 === 0 ? mainCol : goldCol;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(targetX, targetY, popR, popR * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawStarburst(ctx, targetX, targetY - 2, popR * 0.82, popR * 0.16, 4, popP * 0.6, ai % 2 === 0 ? "#ef4444" : goldCol, popFade * 0.92);
      drawStarburst(ctx, targetX, targetY - 2, popR * 0.45, popR * 0.10, 4, 0, "#fffbeb", popFade);
    }
  }

  // --- 3. Red & Solar-Gold Fractal Sky-to-Ground Thunderbolts (2 / 3 / 5 across T1-T3) ---
  const boltCount = vTier === 3 ? 5 : (vTier === 2 ? 3 : 2);
  for (let bi = 0; bi < boltCount; bi++) {
    const bStart = 0.16 + bi * 0.085;
    const bDur = 0.46;
    if (p < bStart || p > bStart + bDur) continue;
    const bp = (p - bStart) / bDur;
    const headFrac = Math.min(1, bp / 0.26);
    const tailFrac = bp > 0.56 ? Math.min(1, (bp - 0.56) / 0.44) : 0;
    const bAlpha = bp < 0.16 ? bp / 0.16 : (bp > 0.62 ? Math.max(0, 1 - (bp - 0.62) / 0.38) : 1);
    const idxOff = bi - (boltCount - 1) / 2;
    const bxTop = fwdX + idxOff * (vTier === 3 ? 22 : 18) * dir - dir * 10;
    const bxBot = fwdX + Math.max(-spreadSpan * 0.45, idxOff * (vTier === 3 ? 19 : 16)) * dir;
    const byBot = groundY + (bi % 2 === 0 ? 2 : -5);
    const thick = (bi === Math.floor(boltCount / 2) ? 4.4 : 3.1) * tierScale;

    drawSunpetalCrimsonThunderBolt(
      ctx,
      bxTop,
      skyY,
      bxBot,
      byBot,
      thick,
      bAlpha * 0.96,
      11.7 + bi * 23.4 + Math.floor(p * 18) * 0.07,
      headFrac,
      tailFrac,
      vTier
    );

    // Impact thunder flash right at bolt touchdown
    if (bp >= 0.22 && bp <= 0.78) {
      const fP = (bp - 0.22) / 0.56;
      const fAlpha = Math.sin(fP * Math.PI);
      const sR = (22 + fP * 24) * tierScale;
      drawStarburst(ctx, bxBot, byBot - 4, sR * 1.15, sR * 0.20, 6, fP * 0.5, "#ef4444", fAlpha * 0.90);
      drawStarburst(ctx, bxBot, byBot - 4, sR * 0.66, sR * 0.12, 4, 0, "#fffbeb", fAlpha);
    }
  }

  // --- 4. Crackling Red-Gold Floor Electricity Sparks, Shockwaves & Crimson Petal Storm ---
  if (p >= 0.32) {
    const bp = Math.min(1, (p - 0.32) / 0.68);
    const settleFade = Math.max(0, 1 - bp);
    const burstFade = Math.sin(Math.min(1, bp * 1.12) * Math.PI);

    // Blazing crimson-gold ground crater & concentric shockwave rings
    ctx.save();
    ctx.translate(fwdX, groundY);
    ctx.scale(1, 0.44);
    const craterR = (42 + bp * 48) * tierScale;
    const gGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, craterR);
    gGrad.addColorStop(0, "rgba(255, 251, 235, 0.85)");
    gGrad.addColorStop(0.38, "rgba(239, 68, 68, 0.62)");
    gGrad.addColorStop(1, "rgba(185, 28, 28, 0)");
    ctx.globalAlpha = settleFade * 0.92;
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.arc(0, 0, craterR, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = (4.0 * settleFade + 1.2) * tierScale;
    ctx.beginPath();
    ctx.arc(0, 0, (24 + bp * 72) * tierScale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = goldCol;
    ctx.lineWidth = (2.8 * settleFade + 0.9) * tierScale;
    ctx.beginPath();
    ctx.arc(0, 0, (14 + bp * 92) * tierScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Branching Crimson-Gold Floor Electricity Sparks radiating horizontally across impact zone
    const floorArcs = vTier === 3 ? 10 : (vTier === 2 ? 7 : 4);
    for (let fi = 0; fi < floorArcs; fi++) {
      const a = (fi / floorArcs) * Math.PI * 2 + bp * 0.4;
      const reach = (32 + bp * 42 + (fi % 3) * 14) * tierScale;
      const fx = fwdX + Math.cos(a) * reach;
      const fy = groundY + Math.sin(a) * reach * 0.40;
      const fPts = buildCrimsonLightningPath(fwdX, groundY, fx, fy, 7, 50 + fi * 13.7 + Math.floor(p * 20) * 0.05, 2);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.strokeStyle = "#ef4444";
      ctx.globalAlpha = burstFade * 0.85;
      ctx.lineWidth = 3.0 * tierScale;
      ctx.beginPath();
      fPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = "#fffbeb";
      ctx.globalAlpha = burstFade * 0.96;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      fPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.restore();
    }

    // Blooming cel-shaded crimson sun-petals fanning upward from the storm crater
    const bloomCount = vTier === 3 ? 12 : (vTier === 2 ? 8 : 5);
    for (let pi = 0; pi < bloomCount; pi++) {
      const fanAng = -Math.PI + ((pi + 0.5) / bloomCount) * Math.PI;
      const dist = (14 + bp * 38) * tierScale;
      drawCelSunPetal(
        ctx,
        fwdX + Math.cos(fanAng) * dist,
        groundY - 4 + Math.sin(fanAng) * dist * 0.72,
        (16 + vTier * 4.5) * (pi % 2 === 0 ? 1.0 : 0.78),
        4.6 + vTier * 0.9,
        fanAng,
        settleFade * 0.95,
        pi % 2 === 0 ? "#ef4444" : "#f43f5e",
        goldCol,
        rimCol
      );
    }
  }
  ctx.restore();
}

export function renderCompanionActionFlourish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  pose: CompanionMotionPose,
  tier: number,
  calmMode: boolean
): void {
  if (pose.flourishKind === "none" || calmMode) return;
  const dir = facing < 0 ? -1 : 1;
  const p = pose.flourishProg;
  const fade = Math.sin(p * Math.PI);
  const vTier = resolveCompanionVisualTier(tier);
  const tierScale = vTier === 3 ? 1.22 : (vTier === 2 ? 1.08 : 0.96);

  // Recover grounded companion world anchor (x/y passed by squad.ts include pose.offsetX/offsetY)
  const baseX = x - pose.offsetX;
  const baseY = y - pose.offsetY;
  const fwd = computeCompanionForwardFxPoint(baseX, baseY, dir, pose.flourishKind);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  // ---------------- IRONWOOD (TANK) ----------------
  if (pose.flourishKind === "ironwood_bash" && p >= 0.18 && p <= 0.86) {
    const bp = (p - 0.18) / 0.68;
    const bFade = Math.sin(bp * Math.PI);
    const fx = fwd.x + dir * (bp * 22);
    const fy = fwd.y;
    const r = (26 + (vTier - 1) * 7) * tierScale;
    const a0 = dir > 0 ? -1.08 : Math.PI - 1.08;
    const a1 = dir > 0 ? 1.08 : Math.PI + 1.08;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.lineCap = "round";

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = bFade * 0.85;
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = (vTier === 3 ? 15 : (vTier === 2 ? 11.5 : 8.5));
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, a0, a1);
    ctx.stroke();

    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = bFade * (vTier === 3 ? 0.62 : 0.46);
    ctx.strokeStyle = vTier >= 2 ? "#f97316" : "#f59e0b";
    ctx.lineWidth = (vTier === 3 ? 13 : (vTier === 2 ? 9.5 : 6.8));
    ctx.beginPath();
    ctx.arc(0, 0, r, a0, a1);
    ctx.stroke();

    ctx.globalAlpha = bFade * 0.94;
    ctx.strokeStyle = vTier === 3 ? "#fef08a" : (vTier === 2 ? "#fbbf24" : "#f59e0b");
    ctx.lineWidth = (vTier === 3 ? 6.0 : (vTier === 2 ? 4.6 : 3.5));
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, a0, a1);
    ctx.stroke();

    ctx.globalAlpha = bFade * 0.98;
    ctx.strokeStyle = "#fffbeb";
    ctx.lineWidth = vTier === 3 ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.80, dir > 0 ? -0.82 : Math.PI - 0.82, dir > 0 ? 0.82 : Math.PI + 0.82);
    ctx.stroke();

    if (vTier >= 2) {
      ctx.globalAlpha = bFade * 0.84;
      ctx.strokeStyle = vTier === 3 ? "#fef08a" : "#fb923c";
      ctx.lineWidth = vTier === 3 ? 3.2 : 2.2;
      const tipX = dir * (r * (1.04 + bp * 0.25));
      ctx.beginPath();
      ctx.moveTo(tipX - dir * 14, -14);
      ctx.lineTo(tipX, 0);
      ctx.lineTo(tipX - dir * 14, 14);
      ctx.stroke();
    }

    const shards = vTier === 3 ? 8 : (vTier === 2 ? 5 : 3);
    for (let i = 0; i < shards; i++) {
      const sa = (dir > 0 ? 0 : Math.PI) + ((i / Math.max(1, shards - 1)) - 0.5) * 1.45;
      const sr = r * (0.96 + bp * 0.58);
      ctx.fillStyle = i % 2 === 0 ? "#fef08a" : (vTier >= 2 ? "#fb923c" : "#a8a29e");
      ctx.globalAlpha = bFade * 0.92;
      ctx.beginPath();
      ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, vTier === 3 ? 3.4 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (pose.flourishKind === "ironwood_bash2") {
    drawIronwoodSpinRibbon(ctx, x, y - 4, p, dir, vTier);
  } else if (pose.flourishKind === "ironwood_bash3") {
    drawIronwoodTectonicSlam(ctx, fwd.x, fwd.y, p, vTier, dir);
  } else if (pose.flourishKind === "ironwood_slam" && p >= 0.54) {
    const sp = (p - 0.54) / 0.46;
    drawIronwoodBastionImpact(ctx, fwd.x, fwd.y, sp, vTier, false);
  } else if (pose.flourishKind === "ironwood_ult") {
    if (p < 0.68) {
      // Airborne forward ground bastion telegraph ring at +116px
      const tp = p / 0.68;
      ctx.save();
      ctx.translate(fwd.x, fwd.y);
      ctx.scale(1, 0.48);
      ctx.globalAlpha = 0.35 + tp * 0.45;
      ctx.strokeStyle = vTier === 3 ? "#fef08a" : "#f59e0b";
      ctx.lineWidth = vTier === 3 ? 3.0 : 2.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, (48 + tp * 18) * tierScale, tp * 2, tp * 2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else {
      const up = (p - 0.68) / 0.32;
      drawIronwoodBastionImpact(ctx, fwd.x, fwd.y, up, vTier, true);
    }
  }

  // ---------------- SUNPETAL (MARKSMAN) ----------------
  else if (pose.flourishKind === "sunpetal_release") {
    drawSunpetalPaperTurnRibbon(ctx, baseX, baseY, dir, p, vTier);
  } else if (pose.flourishKind === "sunpetal_release2") {
    drawSunpetalHit1Shot(ctx, baseX, baseY, fwd.x, fwd.y, dir, p, vTier);
  } else if (pose.flourishKind === "sunpetal_release3") {
    const groundY = baseY + (pose.zHeight || 0) + 10;
    drawSunpetalSolarBloomFinisher(ctx, fwd.x, groundY, p, vTier, dir);
  } else if (pose.flourishKind === "sunpetal_volley") {
    const launchX = baseX + dir * 50;
    const launchY = baseY - 14;
    drawSunpetalVolleyOrRain(ctx, launchX, launchY, fwd.x, fwd.y, dir, p, vTier, false);
  } else if (pose.flourishKind === "sunpetal_ult") {
    // High-arc spin-volley corona around airborne Sunpetal (non-occluding thin ring)
    if (p < 0.72) {
      const cFade = Math.sin((p / 0.72) * Math.PI);
      ctx.save();
      ctx.translate(x, y - 6);
      ctx.scale(1, 0.44);
      ctx.globalAlpha = cFade * (vTier === 3 ? 0.86 : 0.62);
      ctx.strokeStyle = vTier === 3 ? "#fb7185" : "#facc15";
      ctx.lineWidth = vTier === 3 ? 3.6 : 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, (44 + (vTier - 1) * 8), p * 9, p * 9 + Math.PI * 1.4);
      ctx.stroke();
      if (vTier === 3) {
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, 56, -p * 7, -p * 7 + Math.PI * 1.2);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (p >= 0.34) {
      const rp = (p - 0.34) / 0.66;
      const launchX = baseX + dir * 52;
      const launchY = baseY - 46;
      drawSunpetalVolleyOrRain(ctx, launchX, launchY, fwd.x, fwd.y, dir, rp, vTier, true);
    }
  }

  // ---------------- SAGE LIN (SUPPORT) ----------------
  else if (pose.flourishKind === "sage_atk2") {
    drawSagePaperTurnRibbon(ctx, baseX, baseY, dir, p, vTier);
  } else if (pose.flourishKind === "sage_atk3") {
    const groundY = baseY + (pose.zHeight || 0) + 10;
    drawSageCelestialCascade(ctx, fwd.x, groundY, p, vTier, dir);
  } else if (pose.flourishKind === "sage_atk" && p >= 0.14 && p <= 0.90) {
    // Hit 1: Cinema-Polished Forward Cel-Bubble Stream & Mini-Rupture (0% sprite overlap)
    const sp = (p - 0.14) / 0.76;
    const sFade = Math.sin(sp * Math.PI);
    const startX = baseX + dir * 44;
    const startY = baseY - 14;
    const endX = fwd.x + dir * (vTier === 3 ? 30 : 20);
    const endY = fwd.y - 8;
    const travelT = Math.min(1, sp / 0.56);
    const curX = startX + (endX - startX) * travelT;
    const curY = startY + (endY - startY) * travelT + Math.sin(travelT * Math.PI) * -9;

    // 1. Dual-tone flowing aqua liquid ribbon behind the lead cel-bubble
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = sFade * 0.78;
    ctx.strokeStyle = "rgba(14, 116, 144, 0.75)";
    ctx.lineWidth = vTier === 3 ? 7.5 : (vTier === 2 ? 5.6 : 4.0);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const u = (i / 10) * travelT;
      const rx = startX + (endX - startX) * u;
      const ry = startY + (endY - startY) * u + Math.sin(u * Math.PI * 2.5 + sp * 6) * (4.5 + vTier * 1.4);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = sFade * 0.92;
    ctx.strokeStyle = vTier === 3 ? "#a5f3fc" : "#7ef9ff";
    ctx.lineWidth = vTier === 3 ? 3.2 : (vTier === 2 ? 2.4 : 1.8);
    ctx.stroke();
    ctx.restore();

    // 2. Wobbling lead cel-shaded water bubble + trailing satellite cel-bubbles & droplets
    const leadPop = sp > 0.56 ? Math.max(0, 1 - (sp - 0.56) / 0.16) : 1;
    if (leadPop > 0.04) {
      const leadR = (vTier === 3 ? 21 : (vTier === 2 ? 17 : 13.5)) * (0.88 + Math.sin(travelT * Math.PI) * 0.22);
      drawWaterBubble(ctx, curX, curY, leadR, sFade * leadPop * 0.98, vTier, sp * 14);
      if (vTier >= 2) {
        drawWaterBubble(ctx, curX - dir * 18, curY - 12, leadR * 0.56, sFade * leadPop * 0.92, vTier, sp * 16 + 1.5);
      }
    }

    const trailBubbles = vTier === 3 ? 7 : (vTier === 2 ? 5 : 4);
    for (let i = 0; i < trailBubbles; i++) {
      const u = Math.max(0, travelT - (i + 1) * 0.11);
      if (u <= 0.02) continue;
      const bx = startX + (endX - startX) * u + Math.sin(i * 2.3 + sp * 6) * 5;
      const by = startY + (endY - startY) * u + Math.cos(i * 1.9 + sp * 5) * (9 + vTier * 2.2) - sp * 10;
      const br = (4.2 + (i % 3) * 2.3) * (vTier === 3 ? 1.22 : 1.0);
      drawWaterBubble(ctx, bx, by, br, sFade * 0.92, vTier, sp * 11 + i * 2.0);
    }

    const dropCount = vTier === 3 ? 7 : (vTier === 2 ? 5 : 3);
    for (let i = 0; i < dropCount; i++) {
      const u = Math.max(0.05, travelT - i * 0.12);
      const dx = startX + (endX - startX) * u;
      const dy = startY + (endY - startY) * u + ((i % 2 === 0 ? -1 : 1) * (7 + i * 3));
      drawWaterDroplet(ctx, dx, dy, 9.5 + vTier * 2, 2.7 + vTier * 0.5, dir > 0 ? 0 : Math.PI, sFade * 0.92, "#7ef9ff");
    }

    // 3. Crisp reference-matched cel-bubble rupture pop strictly ahead of Sage Lin
    if (sp >= 0.48) {
      const popP = (sp - 0.48) / 0.52;
      const popR = vTier === 3 ? 28 : (vTier === 2 ? 21 : 15);
      drawBubbleRuptureShell(ctx, endX, endY, endY + 18, popR, popP, vTier, dir);
    }
  } else if (pose.flourishKind === "sage_cast" && fade > 0.02) {
    drawSageSanctuary(ctx, fwd.x, fwd.y, p, vTier, false);
  } else if (pose.flourishKind === "sage_ult") {
    if (p < 0.52) {
      // Subtle forward lotus telegraph building while Sage Lin ascends
      const tp = p / 0.52;
      ctx.save();
      ctx.translate(fwd.x, fwd.y);
      ctx.scale(1, 0.48);
      ctx.globalAlpha = 0.25 + tp * 0.45;
      ctx.strokeStyle = vTier === 3 ? "#fde047" : "#2dd4bf";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, (44 + tp * 14) * tierScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      const up = (p - 0.52) / 0.48;
      drawSageSanctuary(ctx, fwd.x, fwd.y, up, vTier, true);
    }
  }

  ctx.restore();
}
