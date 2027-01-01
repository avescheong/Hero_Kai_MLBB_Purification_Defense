import { type HeroTier, drawVfxQuad2x2 } from "./heroTypesAndPose";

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
export function renderT3FloorElectricitySparks(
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
export function renderT3SkyLightningStorm(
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
export function renderCombo3FloorThunder(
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
export function renderCombo3GrandThunder(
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

