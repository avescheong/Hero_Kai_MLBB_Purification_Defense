/**
 * v8.47.0 — Companion Action Choreography Scaffolder
 *
 * Scaffolds expressive, role-distinct procedural motion, anticipation/recoil,
 * afterimage ghosts, and lightweight directional action flourishes on top of
 * the existing 16-frame Companion sprite sheets (Sage Lin, Ironwood Guardian,
 * Sunpetal Archer) without modifying any sprite textures.
 */

import type { ZJumpEval } from "./leapPhysics";
import { thinEdgeTurnScaleX } from "./turnSmoothing";

export type CompanionRole = "support" | "tank" | "marksman" | string;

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
  flourishKind: "none" | "sage_cast" | "sage_atk" | "ironwood_bash" | "ironwood_slam" | "sunpetal_release" | "sunpetal_volley";
  flourishProg: number;
  spinTheta?: number;
  spinDir?: number;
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

/**
 * Evaluates role-tailored kinetic offsets, squash/stretch, tilt, afterimage count,
 * and subtle action flourish progress for an Allied Companion.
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
  let flourishKind: CompanionMotionPose["flourishKind"] = "none";
  let flourishProg = 0;
  let spinTheta: number | undefined;
  let spinDir: number | undefined;

  // 1. Ultimate High-Arc Leap Choreography (highest priority)
  if (inp.ultAnimT > 0) {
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
    const isHeavyBeat = ((inp.atkRow || 0) % 3) === 2;
    flourishProg = ap;

    if (isTank) {
      // Ironwood: windup pull-back (0..0.24) -> heavy shield-bash lunge (0.24..0.64) -> brace recovery
      if (ap < 0.24) {
        const t1 = ap / 0.24;
        offsetX -= dir * t1 * 6;
        rot = -dir * t1 * 0.16;
        scaleX *= 1 + t1 * 0.07;
        scaleY *= 1 - t1 * 0.07;
      } else if (ap < 0.64) {
        const t2 = (ap - 0.24) / 0.40;
        const strike = Math.sin(t2 * Math.PI * 0.85);
        offsetX += dir * (isHeavyBeat ? 19 : 15) * strike;
        offsetY -= strike * 3.5;
        rot = dir * (-0.12 + t2 * 0.34);
        scaleX *= 1 + strike * 0.09;
        scaleY *= 1 - strike * 0.06;
        ghostCount = isHeavyBeat ? 2 : 1;
        ghostSpreadX = -dir * 10;
        ghostSpreadY = 0;
      } else {
        const t3 = (ap - 0.64) / 0.36;
        const settle = 1 - t3;
        offsetX += dir * 6 * settle;
        rot = dir * 0.16 * settle;
      }
      flourishKind = "ironwood_bash";
    } else if (isMarksman) {
      // Sunpetal: taut bow-draw (0..0.28) -> snappy recoil kickback (0.28..0.66) -> nimble spring settle
      if (ap < 0.28) {
        const t1 = ap / 0.28;
        offsetX -= dir * t1 * 4;
        offsetY -= t1 * 2.5;
        rot = -dir * t1 * 0.06;
        scaleX *= 1 - t1 * 0.05;
        scaleY *= 1 + t1 * 0.05;
      } else if (ap < 0.66) {
        const t2 = (ap - 0.28) / 0.38;
        const kick = Math.sin(t2 * Math.PI);
        offsetX -= dir * (isHeavyBeat ? 11 : 8.5) * kick;
        offsetY -= kick * 3;
        rot = -dir * 0.14 * kick;
        scaleX *= 1 + kick * 0.06;
        scaleY *= 1 - kick * 0.05;
        ghostCount = isHeavyBeat ? 1 : 0;
        ghostSpreadX = dir * 7;
        ghostSpreadY = 0;
      } else {
        const t3 = (ap - 0.66) / 0.34;
        const settle = 1 - t3;
        offsetX -= dir * 3 * settle;
        rot = -dir * 0.05 * settle;
      }
      flourishKind = "sunpetal_release";
    } else {
      // Sage Lin: graceful mystic staff arc with subtle levitation & combo-3 jade echo
      const wave = Math.sin(ap * Math.PI);
      offsetX += dir * wave * (isHeavyBeat ? 11 : 8);
      offsetY -= wave * (isHeavyBeat ? 5.5 : 3.5);
      rot = dir * (0.11 - ap * 0.24);
      scaleX *= 1 - wave * 0.03;
      scaleY *= 1 + wave * 0.05;
      ghostCount = isHeavyBeat ? 1 : 0;
      ghostSpreadX = -dir * 8;
      ghostSpreadY = 2;
      flourishKind = "sage_atk";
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
  };
}

/**
 * Renders lightweight, role-specific directional action flourishes directly around
 * the companion's weapon/staff/bow without obscuring the sprite.
 */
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
  if (fade <= 0.02) return;
  const tierScale = tier >= 4 ? 1.18 : (tier >= 2 ? 1.08 : 0.96);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  if (pose.flourishKind === "ironwood_bash" && p >= 0.22 && p <= 0.78) {
    const bp = (p - 0.22) / 0.56;
    const bFade = Math.sin(bp * Math.PI);
    const fx = x + dir * (28 + bp * 16);
    const fy = y - 6;
    ctx.translate(fx, fy);
    ctx.globalAlpha = bFade * 0.72;
    ctx.strokeStyle = tier >= 4 ? "#fde047" : "#f59e0b";
    ctx.lineWidth = (3.4 + (tier >= 4 ? 1.2 : 0)) * tierScale;
    ctx.lineCap = "round";
    ctx.beginPath();
    const r = 24 * tierScale;
    ctx.arc(0, 0, r, dir > 0 ? -0.95 : Math.PI - 0.95, dir > 0 ? 0.95 : Math.PI + 0.95);
    ctx.stroke();
    ctx.globalAlpha = bFade * 0.85;
    ctx.strokeStyle = "#fef9c3";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, dir > 0 ? -0.75 : Math.PI - 0.75, dir > 0 ? 0.75 : Math.PI + 0.75);
    ctx.stroke();
  } else if (pose.flourishKind === "ironwood_slam" && p >= 0.60) {
    const sp = (p - 0.60) / 0.40;
    const sFade = Math.max(0, 1 - sp);
    ctx.translate(x, y + 10);
    ctx.scale(1, 0.48);
    ctx.globalAlpha = sFade * 0.76;
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, (34 + sp * 46) * tierScale, 0, Math.PI * 2);
    ctx.stroke();
  } else if (pose.flourishKind === "sunpetal_release" && p >= 0.25 && p <= 0.72) {
    const sp = (p - 0.25) / 0.47;
    const sFade = Math.sin(sp * Math.PI);
    const bx = x + dir * 26;
    const by = y - 10;
    ctx.translate(bx, by);
    ctx.globalAlpha = sFade * 0.86;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.2;
    const arm = (10 + sp * 8) * tierScale;
    ctx.beginPath();
    ctx.moveTo(-arm, 0); ctx.lineTo(arm, 0);
    ctx.moveTo(0, -arm * 0.75); ctx.lineTo(0, arm * 0.75);
    ctx.stroke();
    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.arc(0, 0, 3.2 * tierScale, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose.flourishKind === "sunpetal_volley") {
    const bx = x + dir * 24;
    const by = y - 12;
    ctx.translate(bx, by);
    ctx.globalAlpha = fade * 0.80;
    ctx.strokeStyle = "#fb7185";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const r = (18 + p * 16) * tierScale;
    ctx.arc(0, 0, r, dir > 0 ? -0.62 : Math.PI - 0.62, dir > 0 ? 0.62 : Math.PI + 0.62);
    ctx.stroke();
  } else if (pose.flourishKind === "sage_atk" && p >= 0.18 && p <= 0.82) {
    const sp = (p - 0.18) / 0.64;
    const sFade = Math.sin(sp * Math.PI);
    const sx = x + dir * 22;
    const sy = y - 14;
    ctx.translate(sx, sy);
    ctx.globalAlpha = sFade * 0.74;
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, (12 + sp * 10) * tierScale, 0, Math.PI * 2);
    ctx.stroke();
  } else if (pose.flourishKind === "sage_cast") {
    ctx.translate(x, y - 4);
    ctx.globalAlpha = fade * 0.72;
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 2; i++) {
      const ang = p * Math.PI * 3.2 + i * Math.PI;
      const px = Math.cos(ang) * 26 * tierScale;
      const py = Math.sin(ang) * 12 * tierScale;
      ctx.fillStyle = i === 0 ? "#a7f3d0" : "#fde047";
      ctx.beginPath();
      ctx.ellipse(px, py, 5.2, 2.6, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
