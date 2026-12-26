window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.COMBAT = (function () {
  /* === BATCH 3: 3-HIT MELEE CHOREOGRAPHY (zero shadowBlur!) === */
  function renderMeleeSlash(ctx, sl) {
    const tProg = 1 - sl.life / sl.maxLife;
    const alpha = Math.max(0, sl.life / sl.maxLife);
    const step = sl.comboStep || (sl.empowered ? 3 : 1);
    ctx.save();
    ctx.translate(sl.x, sl.y);

    if (step === 3) {
      // 360-deg Golden Lotus Finisher + tapered inner arc + spinning petals
      const rOuter = sl.reach * (0.72 + tProg * 0.28);
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 10 * alpha;
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.96;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter * 0.94, sl.ang - sl.halfArc * 1.15, sl.ang + sl.halfArc * 1.15);
      ctx.strokeStyle = "#fef9c3";
      ctx.lineWidth = 16 * alpha;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, rOuter * 0.88, sl.ang - sl.halfArc * 0.9, sl.ang + sl.halfArc * 0.9);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 5 * alpha;
      ctx.stroke();

      // Orbiting petal flecks
      for (let i = 0; i < 6; i++) {
        const a = sl.ang + (i * Math.PI * 2) / 6 + tProg * 2.1;
        const px = Math.cos(a) * (rOuter + 6);
        const py = Math.sin(a) * (rOuter + 6);
        ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#fb7185";
        ctx.beginPath();
        ctx.ellipse(px, py, 6.5 * alpha, 3.2 * alpha, a + 0.6, 0, Math.PI * 2);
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
  function renderLotusMark(ctx, x, y, time, remaining) {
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
  function renderElementalTelegraph(ctx, tg, time) {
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
  function renderUltSanctuaryAct2(ctx, k, time, IMGS, drawSpriteCell) {
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(time * 0.9);
    const uFrame = Math.floor(time * 8) % 4;
    const uScale = 340 * (0.96 + Math.sin(time * 6) * 0.04);
    if (IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
      drawSpriteCell(IMGS.vfx, uFrame, 3, 0, 0, uScale, uScale, false, 0.66);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 170, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(253, 224, 71, 0.78)";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();

    // 6 rising golden lotus lanterns orbiting the sanctuary rim
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const ang = time * 1.45 + (i * Math.PI * 2) / 6;
      const lx = k.x + Math.cos(ang) * 145;
      const ly = k.y + Math.sin(ang) * 145 - 12 - Math.sin(time * 3.5 + i) * 10;
      const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 16);
      g.addColorStop(0, "rgba(254, 249, 195, 0.95)");
      g.addColorStop(0.55, "rgba(253, 224, 71, 0.45)");
      g.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.ellipse(lx, ly, 5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderOverdriveHalo(ctx, k, time) {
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

  return {
    renderMeleeSlash,
    renderLotusMark,
    renderElementalTelegraph,
    renderUltSanctuaryAct2,
    renderOverdriveHalo
  };
})();
