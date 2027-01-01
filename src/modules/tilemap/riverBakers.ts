/**
 * Plug-and-Play Modular River & Shoreline Bakers (v8.61.0)
 * Houses the Y-Forked Turquoise River (Sanctuary Valley) and Curved Lagoon River
 * (Luminous Mire / Sakura Shrine) bakers so future maps can plug in custom bakers cleanly.
 */
import { fillTiledRect } from "./tilemapPrimitives";

export interface RiverBakeContext {
  ctx: CanvasRenderingContext2D;
  def: any;
  IMGS: Record<string, HTMLImageElement>;
  s: number;
  cw: number;
  ch: number;
  tPx: number;
}

export function bakeYForkSlantedRiver({ ctx, def, IMGS, s, cw, ch, tPx }: RiverBakeContext): void {
    // Natural Variable-Width Organic Y-Forked Turquoise River + 3-Layer Seamless Embankment Architecture:
    // 1) Smooth variable-width Catmull-Rom channels + multi-cove central lagoon (zero sharp SW notches)
    // 2) Continuous 4-tier carved 2.5D embankment (turf overhang -> 2.5D stone cliff shelf -> wet moss bevel -> aqua foam rim)
    // 3) Algorithmic shoreline micro-asset dressing along EVERY true outer & inner bank edge (zero isolated floating clumps!)
    const ix = def.centerIsland.x * s;
    const iy = def.centerIsland.y * s;

    const sampleVariableRibbon = (
      nodes: Array<[number, number, number]>,
      expandPx: number,
      wobbleAmp: number,
      seedPhase: number
    ) => {
      const dense: Array<{ x: number; y: number; hw: number }> = [];
      const segSteps = 16;
      for (let i = 0; i < nodes.length - 1; i++) {
        const p0 = nodes[Math.max(0, i - 1)];
        const p1 = nodes[i];
        const p2 = nodes[i + 1];
        const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
        for (let k = 0; k < segSteps; k++) {
          const t = k / segSteps;
          const t2 = t * t;
          const t3 = t2 * t;
          const cr = (a: number, b: number, cc: number, d: number) =>
            0.5 * ((2 * b) + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
          dense.push({
            x: cr(p0[0], p1[0], p2[0], p3[0]),
            y: cr(p0[1], p1[1], p2[1], p3[1]),
            hw: Math.max(40, cr(p0[2], p1[2], p2[2], p3[2])),
          });
        }
      }
      const last = nodes[nodes.length - 1];
      dense.push({ x: last[0], y: last[1], hw: last[2] });

      const leftPts: Array<[number, number, number, number]> = [];  // [wx, wy, nx, ny]
      const rightPts: Array<[number, number, number, number]> = [];
      for (let i = 0; i < dense.length; i++) {
        const prev = dense[Math.max(0, i - 1)];
        const next = dense[Math.min(dense.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const frac = i / Math.max(1, dense.length - 1);
        const wL = Math.sin(frac * Math.PI * 5.5 + seedPhase) * wobbleAmp + Math.cos(frac * Math.PI * 11 + seedPhase * 1.7) * (wobbleAmp * 0.42);
        const wR = Math.sin(frac * Math.PI * 6.0 + seedPhase + 2.1) * wobbleAmp + Math.cos(frac * Math.PI * 10.5 + seedPhase) * (wobbleAmp * 0.42);
        const hwL = dense[i].hw + expandPx + wL;
        const hwR = dense[i].hw + expandPx + wR;
        leftPts.push([dense[i].x + nx * hwL, dense[i].y + ny * hwL, nx, ny]);
        rightPts.push([dense[i].x - nx * hwR, dense[i].y - ny * hwR, -nx, -ny]);
      }
      return { leftPts, rightPts };
    };

    const traceVariableRibbon = (
      c: CanvasRenderingContext2D,
      nodes: Array<[number, number, number]>,
      expandPx: number,
      wobbleAmp: number,
      seedPhase: number,
      offsetY = 0
    ) => {
      const { leftPts, rightPts } = sampleVariableRibbon(nodes, expandPx, wobbleAmp, seedPhase);
      c.beginPath();
      c.moveTo(leftPts[0][0] * s, (leftPts[0][1] + offsetY) * s);
      for (let i = 1; i < leftPts.length; i++) c.lineTo(leftPts[i][0] * s, (leftPts[i][1] + offsetY) * s);
      for (let i = rightPts.length - 1; i >= 0; i--) c.lineTo(rightPts[i][0] * s, (rightPts[i][1] + offsetY) * s);
      c.closePath();
      c.fill();
    };

    const sampleOrganicLagoon = (expandPx: number) => {
      const steps = 72;
      const pts: Array<[number, number, number, number]> = [];
      for (let i = 0; i <= steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const rx = 565 + expandPx;
        const ry = 485 + expandPx;
        const undul =
          Math.sin(ang * 3 + 0.4) * 32 +
          Math.cos(ang * 5 - 0.8) * 16 +
          Math.sin(ang * 7 + 1.2) * 9;
        const sePinch = Math.exp(-Math.pow((ang - 0.92) / 0.42, 2)) * 125;
        const nDiff = Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5));
        const nPinch = Math.exp(-Math.pow(nDiff / 0.45, 2)) * 105;
        const swCove = Math.exp(-Math.pow((ang - 2.48) / 0.45, 2)) * 70;
        const rMod = undul - sePinch - nPinch + swCove;
        const nx = Math.cos(ang);
        const ny = Math.sin(ang);
        pts.push([
          def.centerIsland.x + nx * (rx + rMod),
          def.centerIsland.y + ny * (ry + rMod * 0.85),
          nx,
          ny,
        ]);
      }
      return pts;
    };

    const traceOrganicLagoon = (c: CanvasRenderingContext2D, expandPx: number, offsetY = 0) => {
      const pts = sampleOrganicLagoon(expandPx);
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const px = pts[i][0] * s;
        const py = (pts[i][1] + offsetY) * s;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
    };

    // Variable-width organic channel spines [x, y, halfWidth]
    const nwNodes: Array<[number, number, number]> = [
      [1545, -80, 118],
      [1710, 240, 146],
      [1880, 545, 118],
      [2055, 835, 150],
      [2260, 1130, 232],
      [2460, 1340, 290],
    ];
    const neNodes: Array<[number, number, number]> = [
      [3575, -80, 115],
      [3410, 240, 144],
      [3240, 545, 118],
      [3065, 835, 148],
      [2860, 1130, 232],
      [2660, 1340, 290],
    ];
    // Smoothly originates inside the central lagoon (zero sharp SW rectangular notch!)
    const southNodes: Array<[number, number, number]> = [
      [2535, 1520, 325],
      [2435, 1805, 228],
      [2315, 2055, 156],
      [2180, 2320, 134],
      [2055, 2610, 178],
      [1935, 2940, 215],
    ];

    const fillAllWaterShapes = (c: CanvasRenderingContext2D, expandPx: number, offsetY = 0) => {
      traceVariableRibbon(c, nwNodes, expandPx, 18, 0.7, offsetY);
      traceVariableRibbon(c, neNodes, expandPx, 18, 2.3, offsetY);
      traceVariableRibbon(c, southNodes, expandPx, 18, 4.1, offsetY);
      traceOrganicLagoon(c, expandPx, offsetY);
    };

    // LAYER 1: CONTINUOUS 4-TIER CARVED 2.5D EMBANKMENT ALONG EVERY MILLIMETER OF BOTH INNER & OUTER SHORES
    // Tier A: Soft outer grass/soil turf shadow lip (+36px)
    ctx.save();
    const outerLipGrad = ctx.createLinearGradient(1500 * s, 0, 3600 * s, 0);
    outerLipGrad.addColorStop(0, "rgba(78, 108, 58, 0.42)");
    outerLipGrad.addColorStop(0.48, "rgba(66, 98, 66, 0.42)");
    outerLipGrad.addColorStop(0.58, "rgba(44, 42, 72, 0.48)");
    outerLipGrad.addColorStop(1, "rgba(32, 28, 58, 0.54)");
    ctx.fillStyle = outerLipGrad;
    fillAllWaterShapes(ctx, 36, 4);
    ctx.restore();

    // Tier B: Continuous 2.5D carved rocky embankment cliff shelf (+22px, shifted +8px downward for true isometric drop height!)
    ctx.save();
    const cliffGrad = ctx.createLinearGradient(1600 * s, 0, 3500 * s, 0);
    cliffGrad.addColorStop(0, "#c2b68c");      // Sunlit warm cream-limestone shelf (West)
    cliffGrad.addColorStop(0.47, "#9ca27a");   // Mossy limestone transition
    cliffGrad.addColorStop(0.57, "#565070");   // Twilight weathered slate (East)
    cliffGrad.addColorStop(1, "#433d5c");      // Deep twilight basalt cliff (East)
    ctx.fillStyle = cliffGrad;
    fillAllWaterShapes(ctx, 22, 8);
    ctx.restore();

    // Tier C: Damp mossy shoreline rock bevel (+8px, darker wet stone right at the waterline)
    ctx.save();
    const wetGrad = ctx.createLinearGradient(1600 * s, 0, 3500 * s, 0);
    wetGrad.addColorStop(0, "#5e7c62");
    wetGrad.addColorStop(0.48, "#466e64");
    wetGrad.addColorStop(0.58, "#333a56");
    wetGrad.addColorStop(1, "#282c48");
    ctx.fillStyle = wetGrad;
    fillAllWaterShapes(ctx, 8, 3);
    ctx.restore();

    // LAYER 2: UNIFIED VARIABLE-WIDTH STORYBOOK TURQUOISE WATER + SHALLOW FOAM RIM
    const wCanvas = document.createElement("canvas");
    wCanvas.width = cw;
    wCanvas.height = ch;
    const mCanvas = document.createElement("canvas");
    mCanvas.width = cw;
    mCanvas.height = ch;
    try {
    const wCtx = wCanvas.getContext("2d");
    const mCtx = mCanvas.getContext("2d");
    if (wCtx && mCtx) {
      const svWaterImg = (def.waterTileKey && IMGS[def.waterTileKey]) || IMGS.tileKoiWater;
      fillTiledRect(wCtx, svWaterImg, 0, 0, cw, ch, Math.round(tPx * 1.45));

      const lagGlow = wCtx.createRadialGradient(ix, iy, 95 * s, ix, iy, 920 * s);
      lagGlow.addColorStop(0, "rgba(154, 255, 242, 0.34)");
      lagGlow.addColorStop(0.45, "rgba(62, 214, 212, 0.20)");
      lagGlow.addColorStop(0.82, "rgba(34, 162, 182, 0.14)");
      lagGlow.addColorStop(1, "rgba(28, 128, 156, 0.10)");
      wCtx.fillStyle = lagGlow;
      wCtx.fillRect(0, 0, cw, ch);

      const hemiTint = wCtx.createLinearGradient(1600 * s, 0, 3500 * s, 0);
      hemiTint.addColorStop(0, "rgba(218, 255, 224, 0.10)");
      hemiTint.addColorStop(0.52, "rgba(120, 240, 232, 0.04)");
      hemiTint.addColorStop(1, "rgba(68, 76, 152, 0.18)");
      wCtx.fillStyle = hemiTint;
      wCtx.fillRect(0, 0, cw, ch);

      mCtx.fillStyle = "#ffffff";
      fillAllWaterShapes(mCtx, 0, 0);

      // Shallow aqua shelf + delicate whitewater shoreline foam ring (outer 16px inside water mask)
      const rimCanvas = document.createElement("canvas");
      rimCanvas.width = cw;
      rimCanvas.height = ch;
      try {
        const rCtx = rimCanvas.getContext("2d");
        if (rCtx) {
          rCtx.fillStyle = "rgba(224, 255, 252, 0.42)";
          fillAllWaterShapes(rCtx, 0, 0);
          rCtx.globalCompositeOperation = "destination-out";
          rCtx.fillStyle = "#000000";
          fillAllWaterShapes(rCtx, -16, 0);
          wCtx.drawImage(rimCanvas, 0, 0);
        }
      } finally {
        rimCanvas.width = 0; rimCanvas.height = 0;
      }

      wCtx.globalCompositeOperation = "destination-in";
      wCtx.drawImage(mCanvas, 0, 0);
      ctx.drawImage(wCanvas, 0, 0);
      // Release 9.44 MB water canvas immediately after compositing
      wCanvas.width = 0; wCanvas.height = 0;

      // LAYER 3: ALGORITHMIC CONTINUOUS SHORELINE MICRO-ASSET DRESSING ALONG EVERY TRUE BANK EDGE
      // Downscale mask to 1/4 resolution (~590 KB instead of 9.44 MB GPU->CPU readback) then release both canvases
      const pw = Math.max(64, Math.round(cw * 0.25));
      const ph = Math.max(36, Math.round(ch * 0.25));
      const probeCanvas = document.createElement("canvas");
      probeCanvas.width = pw;
      probeCanvas.height = ph;
      let maskData: Uint8ClampedArray | null = null;
      try {
        const pCtx = probeCanvas.getContext("2d");
        if (pCtx) {
          pCtx.drawImage(mCanvas, 0, 0, pw, ph);
          maskData = pCtx.getImageData(0, 0, pw, ph).data;
        }
      } finally {
        mCanvas.width = 0; mCanvas.height = 0;
        probeCanvas.width = 0; probeCanvas.height = 0;
      }

      const isWaterAt = (wx: number, wy: number) => {
        if (!maskData) return false;
        const px = Math.round(wx * s * 0.25);
        const py = Math.round(wy * s * 0.25);
        if (px < 0 || py < 0 || px >= pw || py >= ph) return false;
        return maskData[(py * pw + px) * 4 + 3] > 128;
      };
      const isExcludedZone = (wx: number, wy: number) => {
        // Keep clear of all 3 bridges, 2 waterfall weirs, North Peninsula cliff rim, SE Willow Promontory & bottom rapids
        if (Math.hypot(wx - 1880, wy - 552) < 155) return true; // Top-West Bridge deck only
        if (Math.hypot(wx - 3240, wy - 552) < 155) return true; // Top-East Bridge deck only
        if (Math.hypot(wx - 2180, wy - 2320) < 170) return true; // Bottom Bridge deck only
        if (Math.hypot(wx - 2150, wy - 1015) < 145) return true; // NW Waterfall Weir
        if (Math.hypot(wx - 2970, wy - 1015) < 145) return true; // NE Waterfall Weir
        if (Math.hypot(wx - 2560, wy - 1010) < 255) return true; // North Peninsula Southern Cliff Rim
        if (wy < 40 || wy > 2820) return true;
        return false;
      };

      const rawLoops: Array<Array<[number, number, number, number]>> = [];
      const nwSamp = sampleVariableRibbon(nwNodes, 0, 18, 0.7);
      const neSamp = sampleVariableRibbon(neNodes, 0, 18, 2.3);
      const soSamp = sampleVariableRibbon(southNodes, 0, 18, 4.1);
      rawLoops.push(nwSamp.leftPts, nwSamp.rightPts, neSamp.leftPts, neSamp.rightPts, soSamp.leftPts, soSamp.rightPts, sampleOrganicLagoon(0));

      const shoreStamps: Array<{ key: string; wx: number; wy: number; size: number; flipX: boolean; rot: number }> = [];
      let hashSeq = 17;
      const nextRand = () => {
        hashSeq = (hashSeq * 1664525 + 1013904223) >>> 0;
        return (hashSeq & 0xffff) / 65536;
      };

      for (const loop of rawLoops) {
        let accumDist = 999;
        let lastX = -9999;
        let lastY = -9999;
        for (const [wx, wy, nx, ny] of loop) {
          const stepD = Math.hypot(wx - lastX, wy - lastY);
          accumDist += stepD;
          lastX = wx;
          lastY = wy;
          if (accumDist < 34) continue;

          // Verify this is a TRUE outer bank edge (26px outward along normal MUST be dry land, NOT inside open water!)
          if (isWaterAt(wx + nx * 28, wy + ny * 28)) continue;
          if (isExcludedZone(wx, wy)) continue;

          accumDist = 0;
          const r1 = nextRand();
          const r2 = nextRand();
          const isEast = wx >= 2680;
          const pushOut = 7 + r1 * 8;
          const sx = wx + nx * pushOut;
          const sy = wy + ny * pushOut;

          // Compact, smaller natural river boulders only (76-102px) + subtle shoreline reeds so every curve flows organically!
          if (isEast) {
            const pick = r1 < 0.88 ? "svShoreBoulderTwilight" : "svShoreReedsCattail";
            shoreStamps.push({
              key: pick,
              wx: pick === "svShoreReedsCattail" ? (wx - nx * 3) : sx,
              wy: pick === "svShoreReedsCattail" ? (wy - ny * 3) : sy,
              size: pick === "svShoreBoulderTwilight" ? (76 + r2 * 26) : (68 + r2 * 18),
              flipX: r2 > 0.5,
              rot: 0,
            });
          } else {
            const pick = r1 < 0.72 ? "svShoreBoulderSunlit" : (r1 < 0.86 ? "svShoreReedsCattail" : "svShoreFernOverhang");
            shoreStamps.push({
              key: pick,
              wx: pick === "svShoreBoulderSunlit" ? sx : (wx - nx * 2),
              wy: pick === "svShoreBoulderSunlit" ? sy : (wy - ny * 2),
              size: pick === "svShoreBoulderSunlit" ? (76 + r2 * 26) : (pick === "svShoreFernOverhang" ? (72 + r2 * 22) : (70 + r2 * 20)),
              flipX: r2 > 0.5,
              rot: 0,
            });
          }
        }
      }

      // Painter's algorithm sort by Y so southern stones overlap northern ones cleanly in 2.5D
      shoreStamps.sort((a, b) => a.wy - b.wy);
      for (const st of shoreStamps) {
        const img = IMGS[st.key];
        if (!img || !img.complete || img.naturalWidth <= 0) continue;
        const dw = Math.round(st.size * s);
        const dh = Math.round((st.size * img.naturalHeight / img.naturalWidth) * s);
        ctx.save();
        ctx.translate(Math.round(st.wx * s), Math.round(st.wy * s));
        if (st.rot) ctx.rotate(st.rot);
        if (st.flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
    }
    } finally {
      wCanvas.width = 0; wCanvas.height = 0;
      mCanvas.width = 0; mCanvas.height = 0;
    }
}

export function bakeCurvedLagoonRiver({ ctx, def, IMGS, s, cw, ch, tPx }: RiverBakeContext): void {
    // Organic Curving River widening smoothly via Gaussian swell into the Central Lagoon (zero pinch/box seams!)
    const isMireRiver = def.curvedStyle === "mire";
    const isSakuraRiver = def.curvedStyle === "sakura";
    const ix = Math.round(def.centerIsland.x * s);
    const iy = Math.round(def.centerIsland.y * s);
    const basinR = Math.max(1, Math.round((isMireRiver ? (def.centerBasinR ?? 345) : (def.centerBasinR ?? 445)) * s));
    const traceRiverShape = (c: CanvasRenderingContext2D, expandPx = 0) => {
      const baseHalfW = (isMireRiver || isSakuraRiver ? (def.riverX2 - def.riverX1) * 0.5 : 212) * s;
      const swellAmp = basinR - baseHalfW;
      const bendAmp = isSakuraRiver ? 56 : 24;
      c.beginPath();
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const y = frac * ch;
        const dy = (y - iy) / (basinR * (isMireRiver ? 0.96 : 1.04));
        const swell = Math.exp(-dy * dy) * swellAmp;
        const lobe = isMireRiver ? (Math.sin(frac * Math.PI * 6) * 28 * s * Math.exp(-dy * dy * 0.5)) : 0;
        const bend = Math.sin(frac * Math.PI * 2) * bendAmp * s * (1 - Math.exp(-dy * dy) * 0.60);
        const x = ix + bend - (baseHalfW + swell + lobe + expandPx);
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const frac = i / steps;
        const y = frac * ch;
        const dy = (y - iy) / (basinR * (isMireRiver ? 0.96 : 1.04));
        const swell = Math.exp(-dy * dy) * swellAmp;
        const lobe = isMireRiver ? (Math.cos(frac * Math.PI * 6) * 28 * s * Math.exp(-dy * dy * 0.5)) : 0;
        const bend = Math.sin(frac * Math.PI * 2) * bendAmp * s * (1 - Math.exp(-dy * dy) * 0.60);
        const x = ix + bend + (baseHalfW + swell + lobe + expandPx);
        c.lineTo(x, y);
      }
      c.closePath();
    };

    // 1) Embankment rim (Sakura uses Natural Riverbank Lego blocks; Luminous Mire uses organic 4-tier shoreline + compact curve-hugging boulders)
    ctx.save();
    if (!isMireRiver) {
      traceRiverShape(ctx, 18);
      ctx.fillStyle = "rgba(18, 42, 46, 0.22)";
      ctx.fill();
      traceRiverShape(ctx, 8);
      ctx.fillStyle = "rgba(32, 68, 66, 0.34)";
      ctx.fill();
    } else {
      traceRiverShape(ctx, 20);
      ctx.fillStyle = "rgba(16, 36, 34, 0.28)";
      ctx.fill();
      traceRiverShape(ctx, 11);
      ctx.fillStyle = "rgba(46, 82, 70, 0.42)";
      ctx.fill();
      traceRiverShape(ctx, 4);
      ctx.fillStyle = "rgba(22, 68, 66, 0.48)";
      ctx.fill();
    }
    ctx.restore();

    // 2) Unified clipped turquoise water fill (zero rectangular gradient cutoff!)
    ctx.save();
    traceRiverShape(ctx, 0);
    ctx.clip("nonzero");
    const waterTileImg = (def.waterTileKey && IMGS[def.waterTileKey]) ? IMGS[def.waterTileKey] : IMGS.tileKoiWater;
    fillTiledRect(ctx, waterTileImg, 0, 0, cw, ch, tPx);
    const lagGlow = ctx.createRadialGradient(ix, iy, basinR * 0.18, ix, iy, basinR * 1.32);
    lagGlow.addColorStop(0, isMireRiver ? "rgba(96, 255, 232, 0.28)" : "rgba(120, 248, 236, 0.24)");
    lagGlow.addColorStop(0.55, isMireRiver ? "rgba(38, 212, 198, 0.12)" : "rgba(48, 200, 204, 0.09)");
    lagGlow.addColorStop(1, "rgba(48, 200, 204, 0)");
    ctx.fillStyle = lagGlow;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();

    // 2A) East Obsidian-Root Bog Fortress Dark-Indigo Water Moat (blueprint right-side dark lagoon!)
    if (isMireRiver) {
      ctx.save();
      const moatCx = 3720 * s, moatCy = 1180 * s, moatRx = 585 * s, moatRy = 460 * s;
      const traceEastMoat = (c: CanvasRenderingContext2D, pad = 0) => {
        c.beginPath();
        const mSteps = 44;
        for (let i = 0; i <= mSteps; i++) {
          const a = (i / mSteps) * Math.PI * 2;
          const wobble = 1 + 0.06 * Math.sin(a * 3 + 0.6) + 0.04 * Math.cos(a * 5);
          const mx = moatCx + Math.cos(a) * (moatRx + pad) * wobble;
          const my = moatCy + Math.sin(a) * (moatRy + pad) * wobble;
          if (i === 0) c.moveTo(mx, my);
          else c.lineTo(mx, my);
        }
        c.closePath();
      };
      traceEastMoat(ctx, 18 * s);
      ctx.fillStyle = "rgba(18, 20, 38, 0.36)";
      ctx.fill();
      traceEastMoat(ctx, 7 * s);
      ctx.fillStyle = "rgba(38, 42, 72, 0.45)";
      ctx.fill();
      traceEastMoat(ctx, 0);
      ctx.clip("nonzero");
      fillTiledRect(ctx, waterTileImg, Math.floor(moatCx - moatRx - 60), Math.floor(moatCy - moatRy - 60), Math.ceil((moatRx + 60) * 2), Math.ceil((moatRy + 60) * 2), tPx);
      const moatTint = ctx.createRadialGradient(moatCx, moatCy, 40 * s, moatCx, moatCy, moatRx * 1.15);
      moatTint.addColorStop(0, "rgba(28, 24, 58, 0.72)");
      moatTint.addColorStop(0.65, "rgba(22, 32, 62, 0.68)");
      moatTint.addColorStop(1, "rgba(18, 28, 52, 0.78)");
      ctx.fillStyle = moatTint;
      ctx.fillRect(moatCx - moatRx - 60, moatCy - moatRy - 60, (moatRx + 60) * 2, (moatRy + 60) * 2);
      ctx.restore();
      // Ring the visible West/North/South shoreline of the East Moat with compact twilight indigo boulders (skipping boardwalk ramps!)
      const moatBoulderImg = IMGS["lmShoreBoulderIndigo"];
      if (moatBoulderImg && moatBoulderImg.complete && moatBoulderImg.naturalWidth > 0) {
        const mbAspect = moatBoulderImg.naturalHeight / moatBoulderImg.naturalWidth;
        const mBoulders = 34;
        for (let i = 0; i < mBoulders; i++) {
          const a = (i / mBoulders) * Math.PI * 2;
          // Only ring West, North-West, South-West, North, South edges (skip far-right offscreen edge)
          if (Math.cos(a) > 0.52) continue;
          const wobble = 1 + 0.06 * Math.sin(a * 3 + 0.6) + 0.04 * Math.cos(a * 5);
          const wx = 3720 + Math.cos(a) * 588 * wobble;
          const wy = 1180 + Math.sin(a) * 462 * wobble;
          // Skip where East boardwalk ramps cross into the fortress
          if (wx < 3520 && (Math.abs(wy - 950) < 95 || Math.abs(wy - 1410) < 95)) continue;
          const h1 = Math.abs(Math.sin(i * 19.19 + 3.1) * 43758.5453) % 1;
          const dw = (64 + h1 * 24) * s;
          const dh = dw * mbAspect;
          ctx.save();
          ctx.translate(wx * s, wy * s);
          if (h1 > 0.5) ctx.scale(-1, 1);
          ctx.drawImage(moatBoulderImg, -dw * 0.5, -dh * 0.5, dw, dh);
          ctx.restore();
        }
      }
    }

    // 2B) Luminous Mire compact curve-hugging river boulders (West mossy fen / East twilight indigo) + subtle glowing cattails
    if (isMireRiver) {
      const mireStamps: Array<{ key: string; wx: number; wy: number; size: number; flipX: boolean }> = [];
      const baseHalfW = ((def.riverX2 - def.riverX1) * 0.5);
      const swellAmpW = (def.centerBasinR ?? 565) - baseHalfW;
      const stepsM = 68;
      for (let side = 0; side < 2; side++) {
        const isEast = side === 1;
        for (let i = 1; i < stepsM; i++) {
          const frac = i / stepsM;
          const wy = frac * def.H;
          // Skip cleanly under Top-Center (635) and Bottom-Center (1715) Timber Lantern Bridges
          if (Math.abs(wy - 635) < 98 || Math.abs(wy - 1715) < 98) continue;
          const dy = (wy - def.centerIsland.y) / ((def.centerBasinR ?? 565) * 0.96);
          const swell = Math.exp(-dy * dy) * swellAmpW;
          const lobe = (isEast ? Math.cos(frac * Math.PI * 6) : Math.sin(frac * Math.PI * 6)) * 28 * Math.exp(-dy * dy * 0.5);
          const bend = Math.sin(frac * Math.PI * 2) * 24 * (1 - Math.exp(-dy * dy) * 0.60);
          const wx = def.centerIsland.x + bend + (isEast ? 1 : -1) * (baseHalfW + swell + lobe + 6);
          const h1 = Math.abs(Math.sin(i * 12.9898 + side * 78.233) * 43758.5453) % 1;
          const h2 = Math.abs(Math.sin(i * 39.346 + side * 11.135) * 24634.6345) % 1;
          const pick = h1 < 0.84 ? (isEast ? "lmShoreBoulderIndigo" : "lmShoreBoulderMoss") : "lmShoreReedsGlow";
          mireStamps.push({
            key: pick,
            wx: wx + (h2 - 0.5) * 12,
            wy: wy + (h1 - 0.5) * 10,
            size: pick === "lmShoreReedsGlow" ? (64 + h2 * 18) : (68 + h2 * 24),
            flipX: h2 > 0.5,
          });
        }
      }
      mireStamps.sort((a, b) => a.wy - b.wy);
      for (const st of mireStamps) {
        const img = IMGS[st.key];
        if (!img || !img.complete || img.naturalWidth <= 0) continue;
        const aspect = img.naturalHeight / img.naturalWidth;
        const dw = st.size * s;
        const dh = dw * aspect;
        ctx.save();
        ctx.translate(st.wx * s, st.wy * s);
        if (st.flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }
    }

    // 3) Hand-painted flat stepping-stones north & south of the central island!
    const stepStones: Array<[number, number, number, number, number]> = (isSakuraRiver || isMireRiver) ? [] : [
      [2475, 1005, 34, 22, -0.15], [2540, 1028, 38, 24, 0.08], [2608, 1012, 32, 20, -0.1],
      [2495, 1875, 34, 22, 0.12], [2562, 1852, 38, 24, -0.06], [2628, 1872, 32, 20, 0.15],
    ];
    ctx.save();
    for (const [sx, sy, rx, ry, rot] of stepStones) {
      ctx.save();
      ctx.translate(sx * s, sy * s);
      ctx.rotate(rot);
      ctx.fillStyle = "rgba(14, 52, 58, 0.45)";
      ctx.beginPath(); ctx.ellipse(2, 3, rx * s, ry * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d9d4be";
      ctx.strokeStyle = "#6e7a64";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * s, ry * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
}
