import type { CompanionVisualTier } from "./companionTypes";
import { drawLotusPetal, drawStarburst } from "./companionTypes";

export function drawSageSanctuary(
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


export function drawSagePaperTurnRibbon(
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
export function drawWaterBubble(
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

export function drawWaterDroplet(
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
export function drawBubbleRuptureShell(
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
export function drawSageCelestialCascade(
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
