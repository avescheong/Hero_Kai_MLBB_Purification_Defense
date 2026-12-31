window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.COMBAT = (function () {
  /* === BATCH 3: 3-HIT MELEE CHOREOGRAPHY (zero shadowBlur!) === */
  function renderMeleeSlash(ctx: CanvasRenderingContext2D, sl: any, IMGS?: Record<string, HTMLImageElement>) {
    const tProg = 1 - sl.life / Math.max(0.01, sl.maxLife || 0.01);
    const alpha = Math.max(0, sl.life / Math.max(0.01, sl.maxLife || 0.01));
    const step = sl.comboStep || (sl.empowered ? 3 : 1);
    const tier = sl.tier === 3 ? 3 : (sl.tier === 2 ? 2 : 1);
    const slashImg = IMGS?.kaiPaintedSlashes;
    if (slashImg && slashImg.complete && slashImg.naturalWidth > 0) {
      const qw = slashImg.naturalWidth / 2;
      const qh = slashImg.naturalHeight / 2;
      const fade = Math.sin(Math.min(1, tProg) * Math.PI * 0.85 + 0.15) * Math.min(1, alpha * 1.45);
      const baseReach = Math.max(68, sl.reach || 88);
      const sz = baseReach * (step === 3 ? 1.92 : 1.58) * (tier === 3 ? 1.18 : (tier === 2 ? 1.08 : 1.0)) * (0.86 + tProg * 0.24);
      const drawQuad = (quad: number, ox: number, oy: number, rot: number, drawSz: number, a: number, comp: GlobalCompositeOperation = "source-over") => {
        const col = quad % 2;
        const row = Math.floor(quad / 2);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, a));
        ctx.globalCompositeOperation = comp;
        ctx.translate(sl.x + ox, sl.y + oy);
        ctx.rotate(rot);
        ctx.drawImage(slashImg, col * qw, row * qh, qw, qh, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
        ctx.restore();
      };
      const fwd = baseReach * (step === 1 ? 0.74 : (step === 3 ? 0.62 : 0.58));
      const ox = Math.cos(sl.ang) * fwd;
      const oy = Math.sin(sl.ang) * fwd * 0.72 + (step === 1 ? (6 - tProg * 20) : -6);
      if (step === 1) {
        // v8.46.3: Rotate Q0 fire arc CCW ~90° sweeping bottom-to-up cleanly outward from Kai's spear
        const rot = sl.ang - Math.PI * 0.44 - tProg * 0.24;
        drawQuad(0, ox, oy, rot, sz * 0.94, fade * 0.96, "source-over");
        if (tier >= 2) {
          drawQuad(0, ox, oy, rot - 0.06, sz * 1.02, fade * (tier === 3 ? 0.58 : 0.36), "lighter");
        }
      } else if (step === 2) {
        const rot = sl.ang - Math.PI * 0.12 - tProg * 0.38;
        drawQuad(1, ox, oy, rot, sz * 1.04, fade * 0.96, "source-over");
        if (tier >= 2) {
          drawQuad(1, ox, oy, rot - 0.08, sz * 1.12, fade * (tier === 3 ? 0.64 : 0.40), "lighter");
        }
      } else {
        const rotWind = sl.ang - Math.PI * 0.85 + tProg * 0.52;
        drawQuad(2, ox, oy, rotWind, sz * 1.06, fade * 0.96, "source-over");
        const rotBolt = sl.ang - Math.PI * 0.18 - tProg * 0.42;
        const boltScale = tier === 3 ? 1.18 : (tier === 2 ? 1.02 : 0.88);
        const boltAlpha = tier === 3 ? 0.94 : (tier === 2 ? 0.78 : 0.64);
        drawQuad(3, ox, oy, rotBolt, sz * boltScale, fade * boltAlpha, "lighter");
      }
      return;
    }
    ctx.save();
    ctx.translate(sl.x, sl.y);

    if (step === 3) {
      // v7.1.0 Grounded Golden Lotus Martial Thrust & Wide Frontal Crescent Wave (no 360° flip ring)
      const rOuter = sl.reach * (0.76 + tProg * 0.30);
      const wideHalf = sl.halfArc * 1.45;
      ctx.globalAlpha = alpha * 0.92;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter, sl.ang - wideHalf, sl.ang + wideHalf);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 14 * alpha;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.98;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter * 0.92, sl.ang - wideHalf * 0.85, sl.ang + wideHalf * 0.85);
      ctx.strokeStyle = "#fef9c3";
      ctx.lineWidth = 8 * alpha;
      ctx.stroke();

      // Directional Golden Staff Thrust Lance Flare
      const tx = Math.cos(sl.ang) * (rOuter * 1.08);
      const ty = Math.sin(sl.ang) * (rOuter * 1.08);
      ctx.beginPath();
      ctx.moveTo(Math.cos(sl.ang) * 18, Math.sin(sl.ang) * 18);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6 * alpha;
      ctx.stroke();

      // Tier 2/3 Celestial outer energy ribbon
      if (tier >= 2) {
        ctx.globalAlpha = alpha * 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, rOuter * 1.10, sl.ang - wideHalf * 1.05, sl.ang + wideHalf * 1.05);
        ctx.strokeStyle = tier === 3 ? "#38bdf8" : "#fbbf24";
        ctx.lineWidth = (tier === 3 ? 6 : 4) * alpha;
        ctx.stroke();
      }
      // Forward directional lotus petal flecks along the crescent
      const pSpan = tier === 3 ? 3 : 2;
      for (let i = -pSpan; i <= pSpan; i++) {
        const a = sl.ang + i * (wideHalf * (tier === 3 ? 0.34 : 0.42));
        const px = Math.cos(a) * (rOuter + 10);
        const py = Math.sin(a) * (rOuter + 10);
        ctx.fillStyle = tier === 3 ? (i % 3 === 0 ? "#fde047" : (i % 3 === 1 ? "#38bdf8" : "#f472b6")) : (i % 2 === 0 ? "#fde047" : "#34d399");
        ctx.beginPath();
        ctx.ellipse(px, py, (6.5 + tier) * alpha, (3.0 + tier * 0.4) * alpha, a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (step === 2) {
      // Hit 2: Reverse Jade Backhand Sweep
      const r = sl.reach * (0.78 + tProg * 0.22);
      const headAng = sl.ang - sl.halfArc + (sl.halfArc * 2) * (1 - tProg);
      ctx.globalAlpha = alpha * 0.92;
      ctx.beginPath();
      ctx.arc(0, 0, r, sl.ang - sl.halfArc, sl.ang + sl.halfArc);
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 12 * alpha;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r - 4, sl.ang - sl.halfArc * 0.8, sl.ang + sl.halfArc * 0.8);
      ctx.strokeStyle = "#ecfdf5";
      ctx.lineWidth = 4.5 * alpha;
      ctx.stroke();

      const sx = Math.cos(headAng) * r, sy = Math.sin(headAng) * r;
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(sx, sy, 6 * alpha, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Hit 1: Left-to-Right Emerald Crescent Sweep
      const r = sl.reach * (0.76 + tProg * 0.24);
      const headAng = sl.ang - sl.halfArc + (sl.halfArc * 2) * tProg;
      ctx.globalAlpha = alpha * 0.92;
      ctx.beginPath();
      ctx.arc(0, 0, r, sl.ang - sl.halfArc, sl.ang + sl.halfArc);
      ctx.strokeStyle = sl.color || "#6ee7b7";
      ctx.lineWidth = 11 * alpha;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.96, sl.ang - sl.halfArc * 0.85, sl.ang + sl.halfArc * 0.85);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3.5 * alpha;
      ctx.stroke();

      const sx = Math.cos(headAng) * r, sy = Math.sin(headAng) * r;
      ctx.fillStyle = "#a7f3d0";
      ctx.beginPath();
      ctx.arc(sx, sy, 5 * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* === LOTUS MARK SEAL (applied by S1, detonated by S2 or Hit-3 Melee!) === */
  function renderLotusMark(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, remaining: number) {
    if (remaining <= 0) return;
    const urgent = remaining < 1.2;
    const pulse = urgent ? (0.75 + Math.sin(time * 18) * 0.25) : (0.85 + Math.sin(time * 6) * 0.15);
    const scale = urgent ? (1.0 + Math.sin(time * 18) * 0.12) : 1.0;
    ctx.save();
    ctx.translate(x, y - 82);
    ctx.rotate(time * (urgent ? 3.2 : 1.4));
    ctx.scale(scale, scale);
    ctx.globalAlpha = pulse;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#6ee7b7";
      ctx.beginPath();
      ctx.ellipse(0, -10, 4.2, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* === READABLE ELEMENTAL BOSS TELEGRAPHS === */
  function renderElementalTelegraph(ctx: CanvasRenderingContext2D, tg: any, time: number) {
    const p = Math.min(1, Math.max(0, 1 - tg.t / Math.max(0.01, tg.maxT)));
    const kind = tg.kind || "void";
    ctx.save();
    ctx.translate(tg.x, tg.y);

    if (kind === "frost") {
      // Icy hexagonal crystal zone + frost spikes around rim
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + time * 0.18;
        const px = Math.cos(a) * tg.r, py = Math.sin(a) * tg.r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
      ctx.beginPath();
      ctx.arc(0, 0, tg.r * p, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#bae6fd";
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + time * 0.18;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(tg.r - 12, -5);
        ctx.lineTo(tg.r + 8, 0);
        ctx.lineTo(tg.r - 12, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (kind === "clockwork") {
      // Golden brass gear ring + 5 volley sightline rays
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 3.2;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, tg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const baseAng = tg.aimAng || 0;
      [-0.36, -0.18, 0, 0.18, 0.36].forEach(off => {
        const ang = baseAng + off;
        ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
        ctx.lineWidth = 6 * (0.4 + p * 0.6);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 460, Math.sin(ang) * 460);
        ctx.stroke();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 460, Math.sin(ang) * 460);
        ctx.stroke();
      });
    } else if (kind === "solar") {
      // Molten cracked magma crater + rising inner flare
      ctx.fillStyle = "rgba(249, 115, 22, 0.18)";
      ctx.beginPath();
      ctx.arc(0, 0, tg.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.fillStyle = "rgba(253, 224, 71, 0.36)";
      ctx.beginPath();
      ctx.arc(0, 0, tg.r * p, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(254, 215, 170, 0.72)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI / 2) + 0.3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * tg.r * 0.45, Math.sin(a) * tg.r * 0.45);
        ctx.lineTo(Math.cos(a + 0.25) * tg.r * 0.85, Math.sin(a + 0.25) * tg.r * 0.85);
        ctx.stroke();
      }
    } else {
      // Void Obsidian Slam Ring
      ctx.beginPath();
      ctx.arc(0, 0, tg.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(126, 34, 206, 0.18)";
      ctx.fill();
      ctx.strokeStyle = tg.color || "#c084fc";
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, tg.r * p, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(236, 72, 153, 0.32)";
      ctx.fill();
      ctx.strokeStyle = "rgba(233, 213, 255, 0.6)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* === 3-ACT ULT SANCTUARY AURA (orbiting golden lotus lanterns!) === */
  function renderUltSanctuaryAct2(ctx: CanvasRenderingContext2D, k: any, time: number, IMGS: Record<string, HTMLImageElement>, _drawSpriteCell: (...args: any[]) => void) {
    const hKey = k && k.heroKey ? String(k.heroKey) : "kai";
    if (hKey === "bug_king" || hKey.endsWith("_king")) {
      const vkRingCol: Record<string, string> = {
        bug_king: "#c084fc", frost_king: "#38bdf8", clockwork_king: "#fbbf24",
        solar_king: "#fb923c", phantom_king: "#e879f9", venom_king: "#a3e635", storm_king: "#facc15"
      };
      const col = vkRingCol[hKey] || "#c084fc";
      ctx.save();
      ctx.translate(k.x, k.y + 10);
      const pulse = 0.96 + Math.sin(time * 6.0) * 0.04;
      const outerR = 186 * pulse;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 1.14, 0, Math.PI * 2);
      ctx.arc(0, -6, 66, 0, Math.PI * 2, true);
      ctx.clip("evenodd");
      const voidImg = IMGS && IMGS.voidVfx;
      if (voidImg && voidImg.complete && voidImg.naturalWidth > 0) {
        const cw = voidImg.naturalWidth / 4, ch = voidImg.naturalHeight / 4;
        const fIdx = Math.floor(time * 6) % 4;
        const sz = outerR * 2.04;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.42;
        ctx.rotate(-time * 0.7);
        ctx.drawImage(voidImg, fIdx * cw, 3 * ch, cw, ch, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
      ctx.restore();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.rotate(time * 1.15);
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 2.0;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.restore();
      return;
    }
    // v8.44.0: Painted VFX Sanctuary Mandala (CUSTOM_06 Row 3 + Row 2 + CUSTOM_21 Q2 vortex) layered under the hero!
    ctx.save();
    ctx.translate(k.x, k.y + 10);
    const pulse = 0.96 + Math.sin(time * 5.2) * 0.04;
    const outerR = 188 * pulse;
    // v8.46.1: Punch a clean 66px inner eye cutout (evenodd clip) so painted Ult VFX blooms in the outer ring without washing out Hero Kai
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 1.16, 0, Math.PI * 2);
    ctx.arc(0, -6, 66, 0, Math.PI * 2, true);
    ctx.clip("evenodd");
    const vfxImg = IMGS && IMGS.vfx;
    if (vfxImg && vfxImg.complete && vfxImg.naturalWidth > 0) {
      const cw = vfxImg.naturalWidth / 4;
      const ch = vfxImg.naturalHeight / 4;
      const fIdx = Math.floor(time * 6) % 4;
      const sz = outerR * 2.08;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.38;
      ctx.rotate(time * 0.55);
      ctx.drawImage(vfxImg, fIdx * cw, 3 * ch, cw, ch, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.24;
      ctx.rotate(-time * 0.85);
      const mSz = outerR * 1.92;
      ctx.drawImage(vfxImg, ((fIdx + 1) % 4) * cw, 2 * ch, cw, ch, -mSz / 2, -mSz / 2, mSz, mSz);
      ctx.restore();
    }
    const impactImg = IMGS && IMGS.kaiTier3ImpactVfx;
    if (impactImg && impactImg.complete && impactImg.naturalWidth > 0) {
      const qw = impactImg.naturalWidth / 2;
      const qh = impactImg.naturalHeight / 2;
      const vSz = outerR * 1.65;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.20;
      ctx.rotate(time * 1.15);
      ctx.drawImage(impactImg, 0, qh, qw, qh, -vSz / 2, -vSz / 2, vSz, vSz);
      ctx.restore();
    }
    ctx.restore();

    // Hollow radial glow: 0% opacity inside r=76px so Kai's feet & silhouette stay crystal clear
    const ringGlow = ctx.createRadialGradient(0, 0, 76, 0, 0, outerR);
    ringGlow.addColorStop(0, "rgba(253, 224, 71, 0)");
    ringGlow.addColorStop(0.58, "rgba(52, 211, 153, 0.09)");
    ringGlow.addColorStop(0.88, "rgba(253, 224, 71, 0.22)");
    ringGlow.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = ringGlow;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Outer Sanctuary Perimeter Ring
    ctx.strokeStyle = "rgba(253, 224, 71, 0.86)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating 8-Petal Botanical Filigree around the outer band (r=118..164, never overlapping hero center)
    ctx.save();
    ctx.rotate(time * 0.72);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? "rgba(253, 224, 71, 0.34)" : "rgba(110, 231, 183, 0.30)";
      ctx.strokeStyle = i % 2 === 0 ? "rgba(254, 240, 138, 0.85)" : "rgba(167, 243, 208, 0.80)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(118, 0);
      ctx.quadraticCurveTo(142, -16, 165, 0);
      ctx.quadraticCurveTo(142, 16, 118, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Crisp inner clear-zone sacred ring at r=64px framing the hero's stance
    ctx.save();
    ctx.rotate(-time * 0.95);
    ctx.strokeStyle = "rgba(254, 249, 195, 0.58)";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.restore();

    // 6 rising golden lotus lanterns orbiting strictly along the outer sanctuary rim (r=154px)
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const ang = time * 1.35 + (i * Math.PI * 2) / 6;
      const lx = k.x + Math.cos(ang) * 154;
      const ly = k.y + Math.sin(ang) * 154 - 10 - Math.sin(time * 3.5 + i) * 9;
      const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 15);
      g.addColorStop(0, "rgba(254, 249, 195, 0.95)");
      g.addColorStop(0.55, "rgba(253, 224, 71, 0.42)");
      g.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.ellipse(lx, ly, 4.8, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderOverdriveHalo(ctx: CanvasRenderingContext2D, k: any, time: number) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const ang = time * 3.4 + (i * Math.PI) / 2;
      const px = k.x + Math.cos(ang) * 44;
      const py = k.y + Math.sin(ang) * 20 - 8;
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#6ee7b7";
      ctx.beginPath();
      ctx.ellipse(px, py, 5.5, 2.8, ang, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* === v6.0 MANGA COMIC CALLOUTS (zero shadowBlur!) === */
  function renderComicCallouts(ctx: CanvasRenderingContext2D, callouts: any[]) {
    if (!callouts || !callouts.length) return;
    for (let i = 0; i < callouts.length; i++) {
      const c = callouts[i];
      const p = 1 - Math.max(0, c.life) / Math.max(0.01, c.maxLife);
      const spring = p < 0.16 ? (1.55 - (p / 0.16) * 0.55) : (p > 0.78 ? 1.0 - ((p - 0.78) / 0.22) * 0.18 : 1.0);
      const alpha = p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1.0;
      const sc = (c.scale || 1.0) * spring;
      const rise = p * 28;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y - rise);
      ctx.rotate(c.tilt || -0.10);
      ctx.scale(sc, sc);
      // 4-point manga spark stars flanking the word
      const sparks = [[-52, -10, 5.5], [52, 8, 4.5], [38, -14, 3.8]];
      for (let s = 0; s < sparks.length; s++) {
        const [sx, sy, sr] = sparks[s];
        ctx.fillStyle = s % 2 === 0 ? (c.fill || "#fde047") : "#ffffff";
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr);
        ctx.lineTo(sx + sr * 0.32, sy - sr * 0.32);
        ctx.lineTo(sx + sr, sy);
        ctx.lineTo(sx + sr * 0.32, sy + sr * 0.32);
        ctx.lineTo(sx, sy + sr);
        ctx.lineTo(sx - sr * 0.32, sy + sr * 0.32);
        ctx.lineTo(sx - sr, sy);
        ctx.lineTo(sx - sr * 0.32, sy - sr * 0.32);
        ctx.closePath();
        ctx.fill();
      }
      ctx.font = "italic 900 19px system-ui, Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      // 2-pass dark comic drop shadow + heavy outline + crisp fill (zero shadowBlur!)
      ctx.fillStyle = "#090d16";
      ctx.fillText(c.text, 2.5, 2.5);
      ctx.strokeStyle = c.stroke || "#090d16";
      ctx.lineWidth = 5.5;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.fill || "#fde047";
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }
  }

  /* === v6.0 OUTER-EDGE MANGA SPEEDLINES (center 72% 100% open!) === */
  function renderComicEdgeSpeedlines(ctx: CanvasRenderingContext2D, vw: number, vh: number, fx: any, calmMode: boolean) {
    if (!fx || fx.timer <= 0 || calmMode) return;
    const prog = Math.max(0, fx.timer / Math.max(0.01, fx.maxTimer));
    const cx = vw * 0.5, cy = vh * 0.5;
    const maxR = Math.hypot(cx, cy) + 20;
    const innerX = vw * 0.14, innerY = vh * 0.14;
    const innerW = vw * 0.72, innerH = vh * 0.72;
    ctx.save();
    // Clip strictly to the outer 14% edge band using evenodd fill rule
    ctx.beginPath();
    ctx.rect(0, 0, vw, vh);
    ctx.rect(innerX, innerY, innerW, innerH);
    ctx.clip("evenodd");
    ctx.globalAlpha = Math.min(0.45, prog * 0.5);
    const col = fx.color || "#fde047";
    for (let i = 0; i < 36; i++) {
      const ang = (i * Math.PI * 2) / 36 + (1 - prog) * 0.08;
      const rIn = Math.min(vw, vh) * (0.34 + ((i * 7) % 5) * 0.035);
      ctx.strokeStyle = i % 3 === 0 ? "#ffffff" : col;
      ctx.lineWidth = i % 2 === 0 ? 3.2 : 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* === v6.0 DUAL-ULT CLASH ENERGY BEAM === */
  function renderClashBeam(ctx: CanvasRenderingContext2D, S: any, calmMode: boolean) {
    const cs = S && S.clashState;
    if (!cs || !cs.active || !cs.target || !S.kai || cs.target.respawnTimer > 0 || S.kai.respawnTimer > 0) return;
    const a = S.kai, b = cs.target;
    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5 - 8;
    const bossCol = b.color || "#c084fc";
    const jitter = calmMode ? 0 : 7;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const t = S.time || 0;

    function strokeHalf(x1: number, y1: number, x2: number, y2: number, color: string) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let i = 1; i < 5; i++) {
        const u = i / 5;
        const off = Math.sin(t * 28 + i * 3.1) * jitter;
        ctx.lineTo(x1 + (x2 - x1) * u + nx * off, y1 + (y2 - y1) * u + ny * off);
      }
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 10;
      ctx.globalAlpha = 0.45;
      ctx.stroke();
      ctx.lineWidth = 4.2;
      ctx.globalAlpha = 0.95;
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    strokeHalf(a.x, a.y - 8, midX, midY, "#fde047");
    strokeHalf(b.x, b.y - 8, midX, midY, bossCol);

    // Midpoint jagged comic starburst
    const spikes = 10;
    const pulse = calmMode ? 1.0 : (0.9 + Math.sin(t * 24) * 0.16);
    const rOut = 28 * pulse, rIn = 12 * pulse;
    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(calmMode ? 0 : t * 2.5);
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i * Math.PI) / spikes;
      const rr = i % 2 === 0 ? rOut : rIn;
      const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, 7 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return {
    renderMeleeSlash,
    renderLotusMark,
    renderElementalTelegraph,
    renderUltSanctuaryAct2,
    renderOverdriveHalo,
    renderComicCallouts,
    renderComicEdgeSpeedlines,
    renderClashBeam
  };
})();

export {};
