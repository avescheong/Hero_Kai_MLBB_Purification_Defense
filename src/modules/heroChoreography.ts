/**
 * Hero Kai MLBB Purification Defense — v8.60.0 (Modular Barrel)
 * Re-exports pose evaluator and thunder VFX from src/modules/choreography/*.
 * Locked Dojo parity preserved 100% (public/kai_animation_dojo.html 0 bytes changed).
 */

import { evaluateZJumpArc, renderLandingImpactFlash } from "./leapPhysics";

export {
  type HeroTier,
  type ChoreoKind,
  type ChoreoState,
  type TierPalette,
  type ChoreoPoseTransform,
  TIER_PALETTES,
  KAI_ULT_ANIM_DUR,
  getHeroTier,
  getTierPalette,
  startChoreography,
  tickChoreography,
  turnScaleX,
  evaluateChoreographyPose,
} from "./choreography/heroTypesAndPose";

export {
  type Combo3ThunderProfile,
  computeT3ForwardStrikePoint,
  getCombo3ThunderProfile,
} from "./choreography/heroThunderFx";

import {
  type HeroTier,
  type ChoreoState,
  getHeroTier,
  getTierPalette,
  drawVfxQuad2x2,
} from "./choreography/heroTypesAndPose";
import {
  computeT3ForwardStrikePoint,
  renderT3FloorElectricitySparks,
  renderT3SkyLightningStorm,
  renderCombo3FloorThunder,
  renderCombo3GrandThunder,
} from "./choreography/heroThunderFx";

export function renderChoreographyUnderlay(
  ctx: CanvasRenderingContext2D,
  k: any,
  time: number,
  IMGS?: Record<string, HTMLImageElement>
) {
  const tier = getHeroTier(k);
  const pal = getTierPalette(tier);

  // Recall Petal-Vortex Ground Seal
  if (k.recallTimer > 0) {
    const pct = Math.max(0, Math.min(1, 1 - k.recallTimer / 3.2));
    ctx.save();
    ctx.translate(k.x, k.y + 10);

    // Glowing elliptical ground vortex
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 62);
    g.addColorStop(0, pal.glow);
    g.addColorStop(0.65, "rgba(253, 224, 71, 0.18)");
    g.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 27, 0, 0, Math.PI * 2);
    ctx.fill();

    // Counter-rotating rune ellipses
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 22, 0, time * 2.8, time * 2.8 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rising skyward light beam in final 45%
    if (pct > 0.50) {
      const bp = (pct - 0.50) / 0.50;
      const bw = 34 * (1 - bp * 0.35);
      const beamG = ctx.createLinearGradient(0, 0, 0, -170);
      beamG.addColorStop(0, `rgba(253, 224, 71, ${0.42 * bp})`);
      beamG.addColorStop(0.55, `rgba(56, 189, 248, ${0.22 * bp})`);
      beamG.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = beamG;
      ctx.fillRect(-bw, -170, bw * 2, 170);
    }
    ctx.restore();
    return;
  }

  const ch: ChoreoState | null = k.choreo || null;
  if (!ch) return;
  const p = Math.max(0, Math.min(1, ch.t / Math.max(0.01, ch.dur)));
  const alpha = Math.sin(p * Math.PI);

  if (ch.kind === "combo1" || ch.kind === "combo2" || ch.kind === "combo3") {
    const impactImg = IMGS?.kaiTier3ImpactVfx;
    ctx.save();
    ctx.translate(k.x, k.y + 10);
    ctx.scale(1, 0.52);
    ctx.globalCompositeOperation = "lighter";
    const runeR = tier === 1 ? 46 : (tier === 2 ? 58 : 72);
    ctx.globalAlpha = alpha * (tier === 1 ? 0.48 : (tier === 2 ? 0.68 : 0.86));
    ctx.strokeStyle = tier === 3 ? "#fde047" : (tier === 2 ? "#fbbf24" : "#f59e0b");
    ctx.lineWidth = tier === 3 ? 3.2 : 2.2;
    ctx.save();
    ctx.rotate(time * 2.2);
    ctx.setLineDash([12, 6]);
    ctx.beginPath(); ctx.arc(0, 0, runeR, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    if (tier >= 2) {
      ctx.save();
      ctx.rotate(-time * 3.1);
      ctx.setLineDash([]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, runeR * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (tier === 3) {
      ctx.save();
      ctx.rotate(time * 2.5);
      ctx.fillStyle = "rgba(253, 224, 71, 0.16)";
      for (let pi = 0; pi < 8; pi++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.ellipse(runeR * 0.48, 0, 18, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // Hit 3 (v8.46.0 / v8.46.4): Electrified Floor Ground Impact + Crackling Floor Electricity Sparks + Earth Cracks
    if (ch.kind === "combo3") {
      const c3Jump = evaluateZJumpArc(p, 76, { touchdownAt: 0.70, gravityExp: 0.76, squashStrength: 0.20 });
      const fwdPt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
      const ix = fwdPt.x;
      const iy = fwdPt.y;

      // v8.48.2: Tier-scaled floor thunder crackle strictly IN FRONT of Kai (T1 thin yellow / T2 thick gold / T3 blue+white+yellow)
      if (p >= 0.48) {
        const ep = Math.min(1, (p - 0.48) / 0.52);
        const isPostLand = p >= 0.60;
        const eFade = isPostLand ? Math.max(0, 1 - (p - 0.68) / 0.32) : Math.min(1, (p - 0.48) / 0.12);
        const flickerSeed = Math.floor(p * 26);
        renderCombo3FloorThunder(ctx, ix, iy, fwdPt.fwdSign, eFade, ep, isPostLand, flickerSeed, tier);
      }

      if (c3Jump.landProgress > 0) {
        const hp = c3Jump.landProgress;
        const hFade = 1 - hp;
        renderLandingImpactFlash(ctx, ix, iy, 88 + tier * 18, hp, tier === 3 ? "#fde047" : "#38bdf8", "#ffffff");
        ctx.save();
        ctx.translate(ix, iy);
        ctx.scale(1, 0.54);
        ctx.strokeStyle = tier === 3 ? "#fde047" : (tier === 2 ? "#7dd3fc" : "#38bdf8");
        ctx.lineWidth = tier === 3 ? 3.5 : 2.4;
        ctx.globalAlpha = hFade * 0.88;
        const rays = tier === 1 ? 6 : (tier === 2 ? 8 : 10);
        for (let ri = 0; ri < rays; ri++) {
          const a = ri * ((Math.PI * 2) / rays) + 0.3;
          const len = (50 + tier * 24) * Math.min(1, hp * 3.0);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a + 0.12) * len * 0.5, Math.sin(a + 0.12) * len * 0.5);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.restore();
        if (impactImg) {
          const smSz = (tier === 3 ? 124 : (tier === 2 ? 96 : 78)) + hp * (tier === 3 ? 136 : 92);
          drawVfxQuad2x2(ctx, impactImg, 1, ix, iy + 2, smSz, smSz, hp * 0.38, hFade * (tier === 3 ? 0.94 : 0.78), "source-over", 0.56);
        }
      }
    }
  } else if (ch.kind === "magic" || ch.kind === "teleport_arrive") {
    ctx.save();
    ctx.translate(k.x, k.y + 10);
    ctx.globalAlpha = alpha * 0.80;
    const rad = ch.kind === "teleport_arrive" ? (26 + p * 54) : (42 + Math.sin(p * Math.PI) * 14);
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rad, rad * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 6-point rotating lotus compass points
    const pts = tier === 3 ? 8 : 6;
    for (let i = 0; i < pts; i++) {
      const a = time * 3.8 + (i * Math.PI * 2) / pts;
      const px = Math.cos(a) * rad * 0.88;
      const py = Math.sin(a) * rad * 0.40;
      ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.secondary;
      ctx.beginPath();
      ctx.arc(px, py, 3.2 + tier * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // v8.46.4: T3 S1 Celestial Thunder floor electricity sparks cleanly IN FRONT of Hero Kai
    if (tier === 3 && ch.kind === "magic" && ch.skillSlot === "s1" && p >= 0.16) {
      const tp = (p - 0.16) / 0.84;
      const tAlpha = tp < 0.2 ? (tp / 0.2) : Math.max(0, 1 - (tp - 0.2) / 0.8);
      const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
      renderT3FloorElectricitySparks(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, tAlpha, tp, tp >= 0.22, Math.floor(p * 28));
    }
    // v8.46.3: Recall-Vortex rising energy column & counter-rotating seal during airborne Ult Sky-Drop
    if (ch.kind === "magic" && ch.skillSlot === "ult") {
      const uJump = evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 });
      // v8.46.4: T3 Ult touchdown floor electricity sparks cleanly IN FRONT of Hero Kai
      if (tier === 3 && uJump.landProgress > 0) {
        const lp = uJump.landProgress;
        const lFade = Math.max(0, 1 - lp);
        const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
        renderT3FloorElectricitySparks(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, lFade, lp, true, Math.floor(p * 30));
      }
      if (p >= 0.10 && p < 0.78) {
        const vp = Math.sin(((p - 0.10) / 0.68) * Math.PI);
        ctx.save();
        ctx.translate(k.x, k.y + 10);
        const bw = (26 + tier * 5) * (0.75 + vp * 0.35);
        const bh = 165 + uJump.z * 0.85;
        const beamG = ctx.createLinearGradient(0, 0, 0, -bh);
        beamG.addColorStop(0, tier === 3 ? `rgba(56, 189, 248, ${0.42 * vp})` : `rgba(253, 224, 71, ${0.42 * vp})`);
        beamG.addColorStop(0.55, `rgba(253, 224, 71, ${0.24 * vp})`);
        beamG.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = beamG;
        for (const [wf, af] of [[1.35, 0.24], [0.85, 0.42], [0.42, 0.62]] as const) {
          ctx.globalAlpha = af;
          ctx.beginPath();
          ctx.moveTo(-bw * wf * 0.72, 0);
          ctx.lineTo(-bw * wf, -bh);
          ctx.lineTo(bw * wf, -bh);
          ctx.lineTo(bw * wf * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";

        ctx.strokeStyle = pal.primary;
        ctx.globalAlpha = 0.72 * vp;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.ellipse(0, 0, 56 + vp * 10, 24 + vp * 4, 0, -time * 5.2, -time * 5.2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (uJump.landProgress > 0) {
        const lp = uJump.landProgress;
        renderLandingImpactFlash(ctx, k.x, k.y + 10, 128 + tier * 18, lp, pal.primary, "#ffffff");
        const impactImg = IMGS?.kaiTier3ImpactVfx;
        if (impactImg) {
          const smSz = 132 + lp * 145;
          drawVfxQuad2x2(ctx, impactImg, 1, k.x, k.y + 12, smSz, smSz, lp * 0.4, (1 - lp) * 0.92, "source-over", 0.56);
          drawVfxQuad2x2(ctx, impactImg, 0, k.x, k.y - 12, 110 + lp * 90, 110 + lp * 90, 0, (1 - lp) * 0.84, "lighter", 1);
        }
      }
    }
  } else if (ch.kind === "ascension") {
    ctx.save();
    ctx.translate(k.x, k.y + 10);
    const beamAlpha = Math.sin(p * Math.PI);
    const beamG = ctx.createLinearGradient(0, 0, 0, -195);
    beamG.addColorStop(0, tier === 3 ? `rgba(56, 189, 248, ${0.52 * beamAlpha})` : `rgba(251, 191, 36, ${0.52 * beamAlpha})`);
    beamG.addColorStop(0.5, `rgba(253, 224, 71, ${0.32 * beamAlpha})`);
    beamG.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = beamG;
    ctx.fillRect(-44 * beamAlpha, -195, 88 * beamAlpha, 195);

    ctx.globalAlpha = beamAlpha * 0.9;
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56 + p * 36, (56 + p * 36) * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draws spiraling petal ribbons, parry deflection hex-shield, and tier flares OVER Hero Kai.
 */
export function renderChoreographyOverlay(
  ctx: CanvasRenderingContext2D,
  k: any,
  time: number,
  IMGS?: Record<string, HTMLImageElement>
) {
  const tier = getHeroTier(k);
  const pal = getTierPalette(tier);

  // Recall Rising Petal Helix
  if (k.recallTimer > 0) {
    const pct = Math.max(0, Math.min(1, 1 - k.recallTimer / 3.2));
    ctx.save();
    ctx.translate(k.x, k.y);
    const petals = 6 + tier * 2;
    for (let i = 0; i < petals; i++) {
      const a = time * (3.2 + pct * 6.5) + (i * Math.PI * 2) / petals;
      const rad = 46 * (1 - pct * 0.42);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad * 0.42 - ((time * 55 + i * 16) % 72) + 12;
      ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.ring;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(px, py, 5.2, 2.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const ch: ChoreoState | null = k.choreo || null;
  if (!ch) return;
  const p = Math.max(0, Math.min(1, ch.t / Math.max(0.01, ch.dur)));
  const fade = Math.sin(p * Math.PI);

  const impactImg = IMGS?.kaiTier3ImpactVfx;
  const slashImg = IMGS?.kaiPaintedSlashes;
  const hasSlashImg = Boolean(slashImg && slashImg.complete && slashImg.naturalWidth > 0);
  if (ch.kind === "combo1" || ch.kind === "combo2") {
    // Hit 1: v8.46.3 outward-rotated fire slash (0% hero block).
    // Hit 2: v8.48.1 pure-code 360° paper-turn wrapping golden-emerald crescent ribbon.
    const isHit1 = ch.kind === "combo1";
    const dir = isHit1 ? 1 : -1;
    const strikeX = k.x + Math.cos(ch.ang) * 76;
    const strikeY = k.y + Math.sin(ch.ang) * 46 - 8;
    if (!isHit1 && p >= 0.12 && p < 0.88) {
      const sp = Math.max(0, Math.min(1, (p - 0.14) / 0.72));
      const hopZ = Math.sin(sp * Math.PI) * 34;
      const spinFade = Math.sin(sp * Math.PI);
      const cy = k.y - hopZ - 14;
      const theta = sp * Math.PI * 2;
      const edgeGlow = Math.abs(Math.sin(theta));
      if (edgeGlow > 0.35) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const hg = ctx.createRadialGradient(k.x, cy, 4, k.x, cy, 62);
        hg.addColorStop(0, "rgba(110, 231, 183, 0.36)");
        hg.addColorStop(0.55, "rgba(253, 224, 71, 0.16)");
        hg.addColorStop(1, "rgba(52, 211, 153, 0)");
        ctx.globalAlpha = spinFade * edgeGlow * 0.85;
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(k.x, cy, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (hasSlashImg) {
        const wSz = (tier === 1 ? 124 : (tier === 2 ? 142 : 158)) * (0.90 + hopZ / 160);
        const wRot = ch.ang + (sp * Math.PI * 1.45 - Math.PI * 0.65) * ch.dir;
        drawVfxQuad2x2(ctx, slashImg, 1, k.x + Math.cos(ch.ang) * 10, cy + 4, wSz, wSz, wRot, spinFade * 0.92, "lighter", 0.72);
        if (tier >= 2) {
          drawVfxQuad2x2(ctx, slashImg, 1, k.x + Math.cos(ch.ang) * 14, cy + 4, wSz * 1.08, wSz * 1.08, wRot - 0.35 * ch.dir, spinFade * 0.45, "lighter", 0.66);
        }
      }
      ctx.save();
      ctx.translate(k.x, cy + 6);
      ctx.scale(1, 0.46);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const arcStart = (sp * Math.PI * 2.2 - 0.9) * ch.dir;
      ctx.globalAlpha = spinFade * 0.82;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 7 + tier * 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 58 + tier * 5, arcStart, arcStart + Math.PI * 1.15);
      ctx.stroke();
      ctx.globalAlpha = spinFade * 0.74;
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 64 + tier * 5, arcStart + 0.3, arcStart + Math.PI * 1.35);
      ctx.stroke();
      ctx.restore();
    } else if (hasSlashImg) {
      const quad = isHit1 ? 0 : 1;
      const baseSz = tier === 1 ? 114 : (tier === 2 ? 138 : 162);
      const sz = baseSz * (0.86 + p * 0.24);
      const fwdDist = isHit1 ? (78 + p * 16) : (64 + p * 16);
      const sx = k.x + Math.cos(ch.ang) * fwdDist;
      const sy = k.y + Math.sin(ch.ang) * 34 + (isHit1 ? (8 - p * 22) : -8);
      const rot = isHit1
        ? (ch.ang - Math.PI * 0.44 - p * 0.24)
        : (ch.ang - Math.PI * 0.10 - p * 0.44);
      drawVfxQuad2x2(ctx, slashImg, quad, sx, sy, sz, sz, rot, fade * 0.96, "source-over", 1);
      if (tier >= 2) {
        drawVfxQuad2x2(ctx, slashImg, quad, sx, sy, sz * 1.09, sz * 1.09, rot + dir * 0.08, fade * (tier === 3 ? 0.64 : 0.40), "lighter", 1);
      }
      if (tier === 3) {
        drawVfxQuad2x2(ctx, slashImg, quad, sx - Math.cos(ch.ang) * 8, sy - 2, sz * 0.92, sz * 0.92, rot - dir * 0.18, fade * 0.48, "lighter", 1);
      }
    } else {
      const layers = tier === 1 ? 1 : (tier === 2 ? 2 : 3);
      for (let l = 0; l < layers; l++) {
        ctx.save();
        ctx.translate(k.x + Math.cos(ch.ang) * 24, k.y - 12);
        ctx.rotate(ch.ang);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = l === 0 ? "#fb923c" : (l === 1 ? "#fde047" : "#ffffff");
        ctx.lineWidth = (11 - l * 2.5) * fade;
        ctx.lineCap = "round";
        ctx.globalAlpha = fade * (0.88 - l * 0.14);
        ctx.beginPath();
        const r = 46 + l * 11 + p * 18;
        ctx.arc(0, 0, r, dir > 0 ? -1.15 : 0.15, dir > 0 ? 0.95 : 2.25, dir < 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (tier === 2 && p >= 0.28 && impactImg) {
      const bp = (p - 0.28) / 0.72;
      const sz = 62 + bp * 44;
      drawVfxQuad2x2(ctx, impactImg, 0, strikeX, strikeY, sz, sz, 0, (1 - bp) * 0.68, "lighter", 1);
    } else if (tier === 3 && p >= 0.22 && impactImg) {
      const bp = (p - 0.22) / 0.78;
      const smSz = 82 + bp * 96;
      const exSz = 92 + Math.sin(bp * Math.PI * 0.85) * 78;
      drawVfxQuad2x2(ctx, impactImg, 1, strikeX, strikeY + 18, smSz, smSz, bp * 0.28, (1 - bp) * 0.88, "source-over", 0.56);
      drawVfxQuad2x2(ctx, impactImg, 0, strikeX, strikeY - 6, exSz, exSz, 0, (1 - bp * 0.82), "lighter", 1);
    }
  } else if (ch.kind === "combo3") {
    // Hit 3: 76px High-Arc 360° Wind Typhoon Spin (follows Kai's Z-height in air, bursts on touchdown)
    const c3Jump = evaluateZJumpArc(p, 76, { touchdownAt: 0.70, gravityExp: 0.76, squashStrength: 0.20 });
    const c3Y = k.y - c3Jump.z;
    if (tier === 1 || !impactImg) {
      if (hasSlashImg) {
        const wSz = 152 + p * 42;
        drawVfxQuad2x2(ctx, slashImg, 2, k.x + Math.cos(ch.ang) * 24, c3Y + 12, wSz, wSz, p * 6.2 * ch.dir, fade * 0.50, "lighter", 0.56);
      } else {
        ctx.save();
        ctx.translate(k.x, k.y - 6);
        ctx.globalAlpha = fade * 0.86;
        const r = 56 + p * 18;
        const startA = p * Math.PI * 4.2 * ch.dir;
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 6.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.44, 0, startA, startA + Math.PI * 1.25);
        ctx.stroke();
        ctx.restore();
      }
    } else if (tier === 2) {
      const vSz = 158 + p * 58;
      drawVfxQuad2x2(ctx, impactImg, 2, k.x + Math.cos(ch.ang) * 26, c3Y + 12, vSz, vSz, p * 6.5 * ch.dir, fade * 0.44, "lighter", 0.52);
      if (hasSlashImg) {
        drawVfxQuad2x2(ctx, slashImg, 2, k.x + Math.cos(ch.ang) * 26, c3Y + 10, 168 + p * 46, 168 + p * 46, p * 7.2 * ch.dir, fade * 0.52, "lighter", 0.56);
      }
    } else {
      const vSz = 192 + p * 82;
      drawVfxQuad2x2(ctx, impactImg, 2, k.x + Math.cos(ch.ang) * 28, c3Y + 14, vSz, vSz, p * 8.2 * ch.dir, fade * 0.48, "lighter", 0.50);
      if (hasSlashImg) {
        const wSz = 196 + p * 58;
        drawVfxQuad2x2(ctx, slashImg, 2, k.x + Math.cos(ch.ang) * 28, c3Y + 10, wSz, wSz, p * 8.4 * ch.dir, fade * 0.52, "lighter", 0.54);
      }
    }
    // v8.48.2: Cinema-Grade Hit 3 Grand Thunder (T1 thin yellow / T2 thick gold / T3 blue+white+yellow) strictly IN FRONT of Kai
    if (p >= 0.42) {
      const seed = Math.floor(p * 24);
      const fwdPt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
      renderCombo3GrandThunder(ctx, fwdPt.x, fwdPt.y, fwdPt.fwdSign, p, seed, tier);
    }
  } else if (ch.kind === "magic") {
    // S1 Celestial Thunder Summoning: Painted Thunder-Plasma Crescent (CUSTOM_23 Q3) + Thunder Pillars!
    if (ch.skillSlot === "s1" && p >= 0.16) {
      const tp = (p - 0.16) / 0.84;
      const tAlpha = tp < 0.2 ? (tp / 0.2) : Math.max(0, 1 - (tp - 0.2) / 0.8);
      const sx = k.x + Math.cos(ch.ang) * 68;
      const sy = k.y + Math.sin(ch.ang) * 42;
      if (hasSlashImg) {
        const cSz = (tier === 1 ? 112 : (tier === 2 ? 142 : 172)) * (0.88 + tp * 0.24);
        const cx = k.x + Math.cos(ch.ang) * 34;
        const cy = k.y + Math.sin(ch.ang) * 20 - 12;
        const cRot = ch.ang - Math.PI * 0.20 - tp * 0.34;
        drawVfxQuad2x2(ctx, slashImg, 3, cx, cy, cSz, cSz, cRot, tAlpha * 0.95, "source-over", 1);
        if (tier >= 2) {
          drawVfxQuad2x2(ctx, slashImg, 3, cx, cy, cSz * 1.12, cSz * 1.12, cRot - 0.10, tAlpha * (tier === 3 ? 0.72 : 0.45), "lighter", 1);
        }
      }
      if (tier === 1 || !impactImg) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#7dd3fc";
        ctx.lineWidth = 4.5 * tAlpha;
        ctx.globalAlpha = tAlpha;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 140);
        ctx.lineTo(sx - 10, sy - 90);
        ctx.lineTo(sx + 10, sy - 46);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        ctx.restore();
      } else if (tier === 2) {
        drawVfxQuad2x2(ctx, impactImg, 1, sx, sy + 6, 75 + tp * 80, 75 + tp * 80, tp * 0.2, (1 - tp) * 0.75, "source-over", 0.56);
        drawVfxQuad2x2(ctx, impactImg, 3, sx, sy - 54, 112, 148, 0, tAlpha * 0.88, "lighter", 1);
      } else {
        // v8.46.4: T3 S1 sky-to-ground lightning storm & floor sparks cleanly IN FRONT of Hero Kai (0% hero overlap)
        const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
        const s1Descend = Math.min(1, tp / 0.20);
        drawVfxQuad2x2(ctx, impactImg, 1, t3Pt.x, t3Pt.y + 6, 92 + tp * 118, 92 + tp * 118, tp * 0.35, (1 - tp) * 0.88, "source-over", 0.56);
        renderT3SkyLightningStorm(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, tAlpha, s1Descend, tp, Math.floor(p * 28), impactImg);
        drawVfxQuad2x2(ctx, impactImg, 0, t3Pt.x, t3Pt.y - 10, 82 + tp * 52, 82 + tp * 52, 0, tAlpha * 0.62, "lighter", 1);
      }
    }
    // Orbiting focus runes + painted Ult VFX bursts (CUSTOM_21 / CUSTOM_23)
    const isUlt = ch.skillSlot === "ult";
    const ultJump = isUlt ? evaluateZJumpArc(p, 112, { touchdownAt: 0.76, gravityExp: 0.72, squashStrength: 0.22 }) : null;
    const ultJumpZ = ultJump ? ultJump.z : 0;
    if (isUlt && ultJump) {
      if (p >= 0.16 && p < 0.78) {
        const apexFade = Math.sin(((p - 0.16) / 0.62) * Math.PI);
        if (hasSlashImg) {
          const wSz = 148 + tier * 24 + apexFade * 28;
          drawVfxQuad2x2(ctx, slashImg, 2, k.x, k.y - ultJumpZ + 6, wSz, wSz, p * 7.5 * ch.dir, apexFade * 0.82, "lighter", 0.54);
        }
        if (impactImg) {
          const vSz = 136 + tier * 26;
          drawVfxQuad2x2(ctx, impactImg, 2, k.x, k.y - ultJumpZ - 2, vSz, vSz, -p * 6.4 * ch.dir, apexFade * 0.72, "lighter", 0.56);
        }
      }
      if (ultJump.landProgress > 0 && impactImg) {
        const lp = ultJump.landProgress;
        const lFade = Math.max(0, 1 - lp);
        if (tier === 3) {
          const t3Pt = computeT3ForwardStrikePoint(k.x, k.y, ch.ang, k.facing ?? ch.dir);
          renderT3SkyLightningStorm(ctx, t3Pt.x, t3Pt.y, t3Pt.fwdSign, lFade, 1.0, lp, Math.floor(p * 30), impactImg);
          drawVfxQuad2x2(ctx, impactImg, 0, t3Pt.x, t3Pt.y - 10, 118 + lp * 96, 118 + lp * 96, lp * 0.35, lFade * 0.86, "lighter", 1);
        } else {
          drawVfxQuad2x2(ctx, impactImg, 3, k.x, k.y - 68, 134 + tier * 22, 186 + tier * 24, 0, lFade * 0.88, "lighter", 1);
          drawVfxQuad2x2(ctx, impactImg, 0, k.x, k.y - 10, 128 + lp * 112, 128 + lp * 112, lp * 0.35, lFade * 0.90, "lighter", 1);
        }
      }
    }
    ctx.save();
    ctx.translate(k.x, k.y - (isUlt ? 8 + ultJumpZ : 14));
    ctx.globalAlpha = fade * 0.90;
    const orbCount = 3 + tier;
    const rx = isUlt ? 60 : 34;
    const ry = isUlt ? 24 : 15;
    for (let i = 0; i < orbCount; i++) {
      const a = p * Math.PI * (isUlt ? 3 : 4) + (i * Math.PI * 2) / orbCount;
      const ox = Math.cos(a) * rx;
      const oy = Math.sin(a) * ry - (isUlt ? 4 : p * 10);
      ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.secondary;
      ctx.beginPath();
      ctx.arc(ox, oy, 3.8 + tier * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (ch.kind === "parry") {
    // Golden Hexagonal Deflection Ward + Counter Spark Burst
    ctx.save();
    ctx.translate(k.x + ch.dir * 24, k.y - 6);
    ctx.globalAlpha = fade * 0.95;
    const hr = 28 + p * 16;
    ctx.strokeStyle = "#fde047";
    ctx.fillStyle = "rgba(253, 224, 71, 0.22)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + p * 0.9;
      const px = Math.cos(a) * hr;
      const py = Math.sin(a) * hr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4 crisp counter-spark needles
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (hr * 0.45), Math.sin(a) * (hr * 0.45));
      ctx.lineTo(Math.cos(a) * (hr * 1.35), Math.sin(a) * (hr * 1.35));
      ctx.stroke();
    }
    ctx.restore();
  } else if (ch.kind === "ascension") {
    // Twin Helix Orbiting Tier Petals + Celestial Crown Flash
    ctx.save();
    ctx.translate(k.x, k.y - 12);
    ctx.globalAlpha = fade * 0.95;
    const count = tier === 3 ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const a = p * Math.PI * 6 + (i * Math.PI * 2) / count;
      const rad = 28 + Math.sin(p * Math.PI) * 34;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad * 0.48 - p * 26;
      ctx.fillStyle = i % 3 === 0 ? pal.primary : (i % 3 === 1 ? pal.secondary : pal.ring);
      ctx.beginPath();
      ctx.ellipse(px, py, 6.2, 2.8, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Tier-Scaled S1 Projectile Aura Overlay (stacks cleanly on top of Kai's S1 projectile).
 * T1 = crisp jade core, T2 = twin orbiting golden petal-blades, T3 = celestial prismatic tri-ring.
 */
export function renderTieredS1Overlay(
  ctx: CanvasRenderingContext2D,
  p: any,
  time: number
) {
  const tier: HeroTier = (p.heroTier === 3 ? 3 : p.heroTier === 2 ? 2 : 1);
  if (tier <= 1) return;
  const pal = getTierPalette(tier);
  const ang = Math.atan2(p.vy, p.vx);

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);

  // Comet ribbon tail
  const tailLen = tier === 3 ? p.r * 3.8 : p.r * 2.6;
  const grad = ctx.createLinearGradient(0, 0, -tailLen, 0);
  grad.addColorStop(0, tier === 3 ? "rgba(56, 189, 248, 0.55)" : "rgba(251, 191, 36, 0.45)");
  grad.addColorStop(0.5, tier === 3 ? "rgba(244, 114, 182, 0.28)" : "rgba(253, 224, 71, 0.22)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(p.r * 0.4, -p.r * 0.65);
  ctx.lineTo(-tailLen, 0);
  ctx.lineTo(p.r * 0.4, p.r * 0.65);
  ctx.closePath();
  ctx.fill();

  // Orbiting blades/petals
  ctx.rotate(time * (tier === 3 ? 11 : 7.5));
  const blades = tier === 3 ? 4 : 2;
  for (let i = 0; i < blades; i++) {
    ctx.rotate((Math.PI * 2) / blades);
    ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.secondary;
    ctx.beginPath();
    ctx.ellipse(p.r * 1.15, 0, p.r * 0.46, p.r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // T3 Celestial outer halo ring
  if (tier === 3) {
    ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 1.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Tier-Scaled Ult Sanctuary Overlay (elevates T2 & T3 Ult visual drama!).
 */
export function renderTieredUltOverlay(
  ctx: CanvasRenderingContext2D,
  k: any,
  time: number
) {
  const tier = getHeroTier(k);
  if (tier <= 1) return;
  const pal = getTierPalette(tier);

  ctx.save();
  ctx.translate(k.x, k.y);

  // T2 & T3: Counter-rotating inner sacred lotus geometry
  ctx.save();
  ctx.rotate(-time * (tier === 3 ? 1.55 : 1.05));
  ctx.strokeStyle = tier === 3 ? "rgba(56, 189, 248, 0.78)" : "rgba(251, 191, 36, 0.72)";
  ctx.lineWidth = tier === 3 ? 3.2 : 2.4;
  const pts = tier === 3 ? 8 : 6;
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const a = (i * Math.PI * 2) / pts;
    const r = i % 2 === 0 ? 124 : 96;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // T3: Extra Celestial outer starlight ring + 6 prismatic floating petals
  if (tier === 3) {
    ctx.save();
    ctx.rotate(time * 0.65);
    ctx.strokeStyle = "rgba(244, 114, 182, 0.62)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 190, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const px = Math.cos(a) * 190;
      const py = Math.sin(a) * 190;
      ctx.fillStyle = i % 2 === 0 ? pal.secondary : pal.ring;
      ctx.beginPath();
      ctx.ellipse(px, py, 9, 4.2, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
