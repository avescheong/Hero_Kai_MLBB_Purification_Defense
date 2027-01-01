import type { CompanionVisualTier } from "./companionTypes";
import { drawStarburst } from "./companionTypes";

export function drawIronwoodBastionImpact(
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
export function drawIronwoodSpinRibbon(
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

export function drawIronwoodTectonicSlam(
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
