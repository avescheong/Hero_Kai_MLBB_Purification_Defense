/**
 * Bug King & 6 Parallel Kings Attack16 Frame Resolver + Signature VFX (v8.61.0)
 */
import { evaluateZJumpArc, renderLandingImpactFlash } from "../leapPhysics";
import { ensureAssetLoaded } from "../assetPipeline";
import { ASSETS } from "../../data/assets";

export function resolveBugKingAttack16(
  IMGS: Record<string, HTMLImageElement>,
  baseKey: string,
  tier: number,
  unit: any
): { img: HTMLImageElement; row: number; col: number } | null {
  const isUlt = (unit.ultAnimT || 0) > 0;
  const isCast = (unit.castAnimT || 0) > 0;
  const isAtk = (unit.attackAnimT || 0) > 0;
  if (!isUlt && !isCast && !isAtk) {
    unit._atk16Active = false;
    return null;
  }
  const tierSuffix = tier === 3 ? "T3" : (tier === 2 ? "T2" : "");
  const key = `${baseKey}Attack16${tierSuffix}`;
  const baseAtkKey = `${baseKey}Attack16`;
  const tierReady = Boolean(IMGS[key] && IMGS[key].complete && IMGS[key].naturalWidth > 0);
  if (!tierReady) ensureAssetLoaded(key, IMGS, ASSETS);
  const baseReady = Boolean(IMGS[baseAtkKey] && IMGS[baseAtkKey].complete && IMGS[baseAtkKey].naturalWidth > 0);
  if (!tierReady && !baseReady) ensureAssetLoaded(baseAtkKey, IMGS, ASSETS);
  const img = tierReady ? IMGS[key] : (baseReady ? IMGS[baseAtkKey] : null);
  if (!img) return null;
  if (isUlt) {
    const p = Math.max(0, Math.min(1, 1 - (unit.ultAnimT || 0) / 0.58));
    const col = p < 0.18 ? 0 : (p < 0.72 ? 1 : (p < 0.88 ? 2 : 3));
    return { img, row: 3, col };
  }
  if (isCast) {
    const p = Math.max(0, Math.min(0.999, 1 - (unit.castAnimT || 0) / 0.36));
    return { img, row: 2, col: Math.floor(p * 4) };
  }
  if (!unit._atk16Active) {
    unit._atk16Active = true;
    unit._atk16Combo = ((unit._atk16Combo || 0) + 1) % 2;
  }
  const p = Math.max(0, Math.min(0.999, 1 - (unit.attackAnimT || 0) / 0.26));
  return { img, row: unit._atk16Combo === 1 ? 1 : 0, col: Math.floor(p * 4) };
}

export function drawBugKingSignatureVfx(
  ctx: CanvasRenderingContext2D | null,
  IMGS: Record<string, HTMLImageElement>,
  variantKey: string,
  x: number,
  y: number,
  facing: number,
  tier: number,
  attackAnimT: number,
  castAnimT: number,
  ultAnimT: number,
  time: number,
  skipTouchdownGate = false
) {
  const isUlt = ultAnimT > 0;
  const isCast = castAnimT > 0;
  const isAtk = attackAnimT > 0;
  if (!ctx || (!isUlt && !isCast && !isAtk)) return;

  const rawUltP = isUlt ? Math.max(0, Math.min(1, 1 - ultAnimT / 0.58)) : 0;
  const bkUltJump = (isUlt && !skipTouchdownGate) ? evaluateZJumpArc(rawUltP, 104, { touchdownAt: 0.72, gravityExp: 0.74, squashStrength: 0.22 }) : null;
  // v8.36.0: Strictly gate Bug King Dive-Ult floor explosion on touchdown (rawUltP >= 0.72)!
  if (isUlt && bkUltJump && bkUltJump.touchdownBurstAlpha <= 0) return;
  const p = isUlt && bkUltJump
    ? bkUltJump.landProgress
    : isUlt && skipTouchdownGate
      ? (0.5 + 0.35 * Math.sin(time * 5.2))
      : isCast
        ? Math.max(0, Math.min(1, 1 - castAnimT / 0.36))
        : Math.max(0, Math.min(1, 1 - attackAnimT / 0.26));
  const fade = isUlt && bkUltJump ? bkUltJump.touchdownBurstAlpha : (isUlt && skipTouchdownGate ? 0.85 : Math.sin(p * Math.PI));
  if (isUlt && bkUltJump && bkUltJump.landProgress > 0) {
    const pCol = variantKey === "frost" ? "#38bdf8"
      : variantKey === "clockwork" ? "#fbbf24"
      : variantKey === "venom" ? "#4ade80"
      : variantKey === "storm" ? "#a78bfa"
      : variantKey === "solar" ? "#fb923c"
      : "#ec4899";
    renderLandingImpactFlash(ctx, x, y + 10, 128 * (tier === 3 ? 1.18 : 1.0), bkUltJump.landProgress, pCol, "#ffffff");
    const smImg = IMGS.kaiTier3ImpactVfx;
    if (!smImg || !smImg.complete || smImg.naturalWidth <= 0) {
      ensureAssetLoaded("kaiTier3ImpactVfx", IMGS, ASSETS);
    }
    if (smImg && smImg.complete && smImg.naturalWidth > 0) {
      const smSz = (128 + bkUltJump.landProgress * 130) * (tier === 3 ? 1.18 : 1.0);
      ctx.save();
      ctx.translate(x, y + 12);
      ctx.scale(1, 0.56);
      ctx.globalAlpha = (1 - bkUltJump.landProgress) * 0.88;
      ctx.drawImage(smImg, smImg.naturalWidth / 2, 0, smImg.naturalWidth / 2, smImg.naturalHeight / 2, -smSz / 2, -smSz / 2, smSz, smSz);
      ctx.restore();
    }
  }
  const tierScale = tier === 3 ? 1.36 : (tier === 2 ? 1.18 : 1.0);
  const baseSz = (isUlt ? 196 : (isCast ? 150 : 112)) * tierScale;
  const sz = baseSz * (0.72 + p * 0.42);
  const ox = isUlt ? 0 : facing * (isCast ? 24 : 32);
  const oy = isUlt ? -6 : -10;

  // Map all 7 Bug Kings to their painted 2x2 VFX quadrant
  // Q0: Void/Phantom Abyssal Rift | Q1: Frost Glacial Nova | Q2: Clockwork Brass Gear-Shockwave | Q3: Venom/Storm Toxic-Tempest
  // Solar Sovereign uses painted Volcanic Solar Fireburst (kaiTier3ImpactVfx Q0 + guardianHeavyFloorVfx Q0 on Ult)
  let img = IMGS.bugKingSignatureVfx;
  let quad = 0;
  if (variantKey === "frost") quad = 1;
  else if (variantKey === "clockwork") quad = 2;
  else if (variantKey === "venom" || variantKey === "storm") quad = 3;
  else if (variantKey === "solar") {
    img = IMGS.kaiTier3ImpactVfx;
    quad = 0;
  } else {
    quad = 0; // "original" (6-Limb Void Bug King) & "phantom" (Abyssal Phantom Lord)
  }

  if (img && img.complete && img.naturalWidth > 0) {
    const col = quad % 2;
    const row = Math.floor(quad / 2);
    const qw = img.naturalWidth / 2;
    const qh = img.naturalHeight / 2;
    const rot = (variantKey === "clockwork" ? p * 1.4 : (isUlt ? p * 0.65 : (facing < 0 ? Math.PI * 0.08 : -Math.PI * 0.08)));

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = Math.min(0.96, fade * (isUlt ? 0.96 : (isCast ? 0.86 : 0.72)));
    ctx.translate(x + ox, y + oy);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.rotate(rot);
    ctx.drawImage(img, col * qw, row * qh, qw, qh, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();

    // Secondary counter-rotating crown burst on Ult or Tier 3
    if (isUlt || tier >= 3) {
      const subImg = (variantKey === "solar" && isUlt && IMGS.guardianHeavyFloorVfx && IMGS.guardianHeavyFloorVfx.complete && IMGS.guardianHeavyFloorVfx.naturalWidth > 0)
        ? IMGS.guardianHeavyFloorVfx
        : img;
      const subCol = (subImg === IMGS.guardianHeavyFloorVfx) ? 0 : col;
      const subRow = (subImg === IMGS.guardianHeavyFloorVfx) ? 0 : row;
      const sqw = subImg.naturalWidth / 2;
      const sqh = subImg.naturalHeight / 2;
      const sz2 = sz * (isUlt ? 1.18 : 0.84);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(0.75, fade * (isUlt ? 0.68 : 0.42));
      ctx.translate(x + ox * 0.6, y + oy);
      ctx.rotate(-rot * 1.35 + time * 0.8);
      ctx.drawImage(subImg, subCol * sqw, subRow * sqh, sqw, sqh, -sz2 / 2, -sz2 / 2, sz2, sz2);
      ctx.restore();
    }
  }
}
