import type { CompanionVisualTier } from "./companionTypes";
import { drawStarburst } from "./companionTypes";

export function drawSunpetalVolleyOrRain(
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
export function drawSunpetalHit1Shot(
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
export function drawSunpetalPaperTurnRibbon(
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
export function drawSunpetalSolarBloomFinisher(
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

