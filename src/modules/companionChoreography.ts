/**
 * v8.60.0 — Companion Action Choreography & Cinema-Grade T1->T2->T3 VFX Engine (Modular Barrel)
 * Re-exports types, timings, pose evaluator, and role FX from src/modules/choreography/*.
 * Locked Dojo parity preserved 100% (public/companion_animation_dojo.html 0 bytes changed).
 */

export {
  type CompanionRole,
  type CompanionVisualTier,
  type CompanionFlourishKind,
  type CompanionMotionPose,
  type CompanionMotionInput,
  type CompanionForwardFxPoint,
  type CompanionRoleTimingSpec,
  type CompanionActionTimings,
  COMPANION_DOJO_TIMINGS,
  resolveCompanionVisualTier,
  heroKeyToCompanionRole,
  getCompanionActionTimings,
  computeCompanionForwardFxPoint,
  evaluateCompanionMotion,
} from "./choreography/companionTypes";

import {
  type CompanionMotionPose,
  resolveCompanionVisualTier,
  computeCompanionForwardFxPoint,
} from "./choreography/companionTypes";
import {
  drawSageSanctuary,
  drawSagePaperTurnRibbon,
  drawSageCelestialCascade,
  drawWaterBubble,
  drawWaterDroplet,
  drawBubbleRuptureShell,
} from "./choreography/companionSageFx";
import {
  drawIronwoodBastionImpact,
  drawIronwoodSpinRibbon,
  drawIronwoodTectonicSlam,
} from "./choreography/companionIronwoodFx";
import {
  drawSunpetalVolleyOrRain,
  drawSunpetalHit1Shot,
  drawSunpetalPaperTurnRibbon,
  drawSunpetalSolarBloomFinisher,
} from "./choreography/companionSunpetalFx";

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
